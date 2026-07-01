import uvicorn
import os
import sys

# In windowed mode (no console), standard streams are None. Mock them to prevent crashes.
if sys.stdout is None:
    sys.stdout = open(os.devnull, "w")
if sys.stderr is None:
    sys.stderr = open(os.devnull, "w")
if sys.stdin is None:
    sys.stdin = open(os.devnull, "r")

# Add the backend directory to sys.path so that 'app' can be imported
base_path = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
backend_path = os.path.join(base_path, "backend")
sys.path.append(backend_path)

if __name__ == "__main__":
    print(f"DEBUG: sys.path = {sys.path}")
    print(f"DEBUG: base_path = {base_path}")
    
    try:
        import fastapi
        print(f"DEBUG: fastapi found at {fastapi.__file__}")
    except ImportError as e:
        print(f"ERROR: fastapi not found! {e}")
        
    try:
        # Use the app object from backend.app.main
        from app.main import app
        
        print("Starting Corporate Attendance System...")
        # Get port from environment or use default
        port = int(os.environ.get("PORT", 8000))
        host = os.environ.get("HOST", "127.0.0.1")
        
        import threading
        import webbrowser
        import time

        def open_browser():
            time.sleep(1.5)
            webbrowser.open(f"http://{host}:{port}")

        threading.Thread(target=open_browser, daemon=True).start()
        
        uvicorn.run(app, host=host, port=port)
    except Exception as e:
        print(f"CRITICAL ERROR: {e}")
        import traceback
        traceback.print_exc()
        try:
            input("Press Enter to exit...")
        except (EOFError, RuntimeError):
            pass
