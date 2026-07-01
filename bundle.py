import subprocess
import os
import sys
import shutil

def run_command(command, cwd=None):
    print(f"Running: {command}")
    result = subprocess.run(command, shell=True, cwd=cwd)
    if result.returncode != 0:
        print(f"Error running command: {command}")
        return False
    return True

def main():
    # 1. Build frontend
    print("\n--- Phase 1: Building Frontend ---")
    if not run_command("npm run build", cwd="frontend"):
        print("Warning: Frontend build failed. Using existing dist if available.")

    # 2. Bundle with PyInstaller
    print("\n--- Phase 2: Bundling with PyInstaller ---")
    
    # Path to venv pyinstaller
    pyinstaller_path = os.path.join(".venv", "Scripts", "pyinstaller.exe")
    if not os.path.exists(pyinstaller_path):
        print(f"Error: {pyinstaller_path} not found. Please install pyinstaller in the venv.")
        return

    # Data files to include
    # Format: "source;destination"
    dist_data = "frontend/dist;frontend/dist"
    backend_data = "backend;backend"
    cv2_data = ".venv/Lib/site-packages/cv2/data;cv2/data"
    
    # Path to site-packages in venv
    site_packages = os.path.join(".venv", "Lib", "site-packages")
    
    # PyInstaller command
    cmd = [
        f"\"{pyinstaller_path}\"",
        "--noconfirm",
        "--onefile",
        f"--paths \"{site_packages}\"",
        "--windowed", # Uncomment if you want to hide the console
        f"--add-data \"{dist_data}\"",
        f"--add-data \"{backend_data}\"",
        f"--add-data \"{cv2_data}\""
    ]
    
    if os.path.exists("backend/.env"):
        cmd.append("--add-data \"backend/.env;.\"")
        
    cmd.extend([
        "--name \"CorporateAttendanceSystem\"",
        # Collect all dependencies for major libraries
        "--collect-all \"fastapi\"",
        "--collect-all \"uvicorn\"",
        "--collect-all \"starlette\"",
        "--collect-all \"pydantic\"",
        "--collect-all \"sqlmodel\"",
        "--collect-all \"deepface\"",
        "--collect-all \"tf_keras\"",
        "--collect-all \"mtcnn\"",
        "--collect-all \"tensorflow\"",
        "--collect-all \"apscheduler\"",
        "--collect-all \"twilio\"",
        "--collect-all \"alembic\"",
        "--collect-all \"pydantic_settings\"",
        "--collect-all \"psycopg2\"",
        "--collect-all \"asyncpg\"",
        "--collect-all \"sqlalchemy\"",
        "--collect-all \"cv2\"",
        "--collect-all \"torch\"",
        # Hidden imports as backup
        "--hidden-import \"tf_keras.api\"",
        "--hidden-import \"email.mime.multipart\"",
        "--hidden-import \"email.mime.text\"",
        "--hidden-import \"email.mime.base\"",
        "--hidden-import \"aiosqlite\"",
        "--hidden-import \"sqlalchemy.ext.asyncio\"",
        "entrypoint.py"
    ])

    print(f"Executing: {' '.join(cmd)}")
    if run_command(" ".join(cmd)):
        print("\n" + "="*50)
        print("BUILD SUCCESSFUL!")
        print("Executable location: dist/CorporateAttendanceSystem.exe")
        print("="*50)
    else:
        print("\n" + "="*50)
        print("BUILD FAILED.")
        print("Check the error messages above.")
        print("="*50)

if __name__ == "__main__":
    main()
