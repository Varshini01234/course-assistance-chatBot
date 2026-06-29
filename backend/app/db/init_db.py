import os
import sys
import logging
from sqlalchemy import create_engine, text
from sqlalchemy.engine.url import make_url
from sqlalchemy.exc import OperationalError
from alembic.config import Config
from alembic import command

# Use uvicorn error logger to display messages with uvicorn's formatting on startup
logger = logging.getLogger("uvicorn.error")

def check_and_create_database(database_url: str) -> bool:
    """
    Verifies that the target database exists. If it does not exist,
    connects to the default 'postgres' database and attempts to create it automatically.
    Returns True if the database was created, False if it already existed.
    """
    url = make_url(database_url)
    db_name = url.database

    # Attempt to connect to the target database directly to see if it exists
    target_engine = create_engine(database_url)
    try:
        with target_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        target_engine.dispose()
        return False
    except OperationalError as e:
        target_engine.dispose()
        err_msg = str(e)

        # 1. Invalid credentials
        if "password authentication failed" in err_msg or "authentication failed" in err_msg:
            msg = (
                "\n=======================================================\n"
                "DATABASE ERROR: Invalid Credentials\n"
                "Could not authenticate with PostgreSQL server.\n"
                "Please verify the username and password in backend/.env.\n"
                "=======================================================\n"
            )
            print(msg, file=sys.stderr)
            logger.error(msg)
            sys.exit(1)

        # 2. Connection failure (server is offline or host/port is wrong)
        elif (
            "could not connect to server" in err_msg
            or "connection refused" in err_msg
            or "Is the server running" in err_msg
            or "timeout expired" in err_msg
        ):
            msg = (
                "\n=======================================================\n"
                "DATABASE ERROR: Connection Failure\n"
                "Could not connect to the PostgreSQL server.\n"
                "Please verify that:\n"
                "  1. PostgreSQL is installed and running on your machine.\n"
                f"  2. Host and port match settings: {url.host}:{url.port}\n"
                "=======================================================\n"
            )
            print(msg, file=sys.stderr)
            logger.error(msg)
            sys.exit(1)

        # 3. Database does not exist
        elif "does not exist" in err_msg or "FATAL: database" in err_msg:
            msg = f"Database '{db_name}' does not exist. Attempting to create it automatically..."
            print(msg, file=sys.stderr)
            logger.info(msg)
            
            # Construct a connection string for the default 'postgres' database
            postgres_url = url._replace(database="postgres")
            postgres_engine = create_engine(postgres_url, isolation_level="AUTOCOMMIT")

            try:
                with postgres_engine.connect() as conn:
                    # Double-check if the database exists in pg_database
                    result = conn.execute(
                        text("SELECT 1 FROM pg_database WHERE datname = :dbname"),
                        {"dbname": db_name}
                    )
                    exists = result.scalar()
                    if not exists:
                        conn.execute(text(f'CREATE DATABASE "{db_name}"'))
                        msg_success = f"Database '{db_name}' created successfully."
                        print(msg_success, file=sys.stderr)
                        logger.info(msg_success)
                        postgres_engine.dispose()
                        return True
            except OperationalError as pg_err:
                postgres_engine.dispose()
                pg_err_msg = str(pg_err)
                if "password authentication failed" in pg_err_msg or "authentication failed" in pg_err_msg:
                    msg_cred = (
                        "\n=======================================================\n"
                        "DATABASE ERROR: Invalid Credentials (default DB)\n"
                        "Failed to authenticate when connecting to 'postgres' system database.\n"
                        "=======================================================\n"
                    )
                    print(msg_cred, file=sys.stderr)
                    logger.error(msg_cred)
                else:
                    msg_fail = f"\nFailed to create database '{db_name}'. Details: {pg_err_msg}\n"
                    print(msg_fail, file=sys.stderr)
                    logger.error(msg_fail)
                sys.exit(1)
            except Exception as creation_err:
                postgres_engine.dispose()
                msg_err = f"\nUnexpected error creating database '{db_name}'. Details: {creation_err}\n"
                print(msg_err, file=sys.stderr)
                logger.error(msg_err)
                sys.exit(1)

            postgres_engine.dispose()
            return False
        else:
            # Other database operational errors
            msg_other = (
                "\n=======================================================\n"
                "DATABASE ERROR: Unhandled Operational Error\n"
                f"Details: {err_msg}\n"
                "=======================================================\n"
            )
            print(msg_other, file=sys.stderr)
            logger.error(msg_other)
            sys.exit(1)

def run_migrations(database_url: str):
    """
    Applies Alembic migrations programmatically up to 'head'.
    """
    try:
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        alembic_ini_path = os.path.join(base_dir, "alembic.ini")

        # Load Alembic configuration
        alembic_cfg = Config(alembic_ini_path)
        alembic_cfg.set_main_option("sqlalchemy.url", database_url)
        alembic_cfg.set_main_option("script_location", os.path.join(base_dir, "alembic"))

        logger.info("Applying database migrations...")
        command.upgrade(alembic_cfg, "head")
        logger.info("Migrations Applied")
    except Exception as migration_err:
        logger.error("\n=======================================================")
        logger.error("MIGRATION ERROR: Failed to apply database migrations.")
        logger.error(f"Details: {migration_err}")
        logger.error("=======================================================\n")
        sys.exit(1)

def init_db(database_url: str):
    """
    Complete DB startup initialization flow.
    Checks and creates the database if missing, establishes connection, and runs migrations.
    """
    # 1. Check/create database
    db_created = check_and_create_database(database_url)

    # 2. Verify target connection is successful
    target_engine = create_engine(database_url)
    try:
        with target_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        logger.info("Database Connected")
    except OperationalError as verify_err:
        logger.error(f"Failed to connect to database after verification. Details: {verify_err}")
        sys.exit(1)
    finally:
        target_engine.dispose()

    # 3. Run Alembic migrations
    run_migrations(database_url)
