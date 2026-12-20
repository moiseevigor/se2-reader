"""Loopback reader for the static Atlas and its same-origin evidence files."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class ReaderServer(ThreadingHTTPServer):
    # A cold reader loads many independent ES modules in parallel.
    request_queue_size = 128


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8766)
    args = parser.parse_args()
    handler = partial(SimpleHTTPRequestHandler, directory=str(Path(__file__).resolve().parent / 'public'))
    with ReaderServer(('127.0.0.1', args.port), handler) as server:
        print(f'Reader at http://127.0.0.1:{server.server_port}/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
