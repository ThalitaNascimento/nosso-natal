import socket,http.server,os,webbrowser
from pathlib import Path
os.chdir(Path(__file__).resolve().parent/'dist')
server=http.server.ThreadingHTTPServer(('',8080),http.server.SimpleHTTPRequestHandler)
url='http://'+socket.gethostbyname(socket.gethostname())+':8080/'
print('Abra no celular conectado ao mesmo Wi-Fi:',url)
webbrowser.open(url)
server.serve_forever()
