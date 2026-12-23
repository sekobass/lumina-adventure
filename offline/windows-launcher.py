"""Windows portable launcher. Game files are bundled; saves remain in browser."""
import ctypes
import functools
import http.client
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import sys
import threading
import webbrowser

PORT = 8765
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent)) / "game"
MARKER = "/__lumina_local_status"
TOKEN = "lumina-adventure-local-v1"

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp"}
    def do_GET(self):
        if self.headers.get("Host") != f"127.0.0.1:{PORT}":
            self.send_error(403)
            return
        if self.path == MARKER:
            data = TOKEN.encode("ascii")
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()
    def list_directory(self, path):
        self.send_error(403)
        return None
    def log_message(self, *args):
        pass

def existing_game():
    conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=2)
    try:
        conn.request("GET", MARKER)
        response = conn.getresponse()
        return response.status == 200 and response.read(128) == TOKEN.encode("ascii")
    except OSError:
        return False
    finally:
        conn.close()

def dialog(text, flags=0):
    return ctypes.windll.user32.MessageBoxW(None, text, "ルミナの冒険譚", flags)

def main():
    if not (ROOT / "index.html").is_file():
        raise RuntimeError("ゲームファイルが見つかりません。")
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Handler, directory=str(ROOT)))
    except OSError:
        if existing_game():
            webbrowser.open(URL)
            return
        raise RuntimeError("ポート8765が使用中です。別のアプリを終了してください。セーブ先を維持するためポートは変更しません。")
    with server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            if not webbrowser.open(URL):
                dialog("ブラウザで " + URL + " を開いてください。")
            dialog("ルミナが起動しました。\n\nゲームを終了するまで、この画面を閉じないでください。\n設定からJSONのバックアップを保存できます。\n\n終了するときは、ブラウザのゲーム画面を閉じてからOKを押してください。")
        finally:
            server.shutdown()
            worker.join(timeout=5)

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        dialog(str(e), 16)
        sys.exit(1)
