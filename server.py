# Lokalny server pre hru: ako "python -m http.server", ale prehliadac si nepamata stare subory (vzdy najnovsia verzia).
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qs
import os, re

KOREN = os.path.dirname(os.path.abspath(__file__))

class BezCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    # hra.foto() (src/foto.js): ulozi zaber do foto/<sada>/<meno>.jpg
    def do_POST(self):
        u = urlsplit(self.path)
        meno = parse_qs(u.query).get('p', [''])[0]
        # hlavicka X-Foto: cudzia stranka ju bez povolenia (preflight) poslat nevie
        if u.path != '/foto' or self.headers.get('X-Foto') != '1' or not re.fullmatch(r'[\w-]+(/[\w-]+){1,2}', meno, re.ASCII):
            return self.send_error(400)
        n = int(self.headers.get('Content-Length') or 0)
        if not 0 < n <= 8_000_000:
            return self.send_error(413)
        data = self.rfile.read(n)
        if not data.startswith(b'\xff\xd8'):     # len JPEG
            return self.send_error(415)
        ciel = os.path.join(KOREN, 'foto', *meno.split('/')) + '.jpg'
        os.makedirs(os.path.dirname(ciel), exist_ok=True)
        with open(ciel, 'wb') as f:
            f.write(data)
        odpoved = ciel.replace('\\', '/').encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(odpoved)))
        self.end_headers()
        self.wfile.write(odpoved)

PORT = int(os.environ.get('PORT', 8125))   # launch.json moze dat iny port, ked je 8125 obsadeny
print(f'Hra bezi na http://localhost:{PORT}')
ThreadingHTTPServer(('127.0.0.1', PORT), BezCache).serve_forever()
