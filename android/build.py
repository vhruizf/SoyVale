#!/usr/bin/env python3
"""Arma el APK de Soy Vale (antes Valentina Sobre Ruedas) sin el Android SDK.

Usa las piezas ya compiladas de android/prebuilt (manifiesto binario, classes.dex,
resources.arsc), mete el juego de game/ como assets, ajusta la versión y firma con
jarsigner (firma v1, suficiente para targetSdk 29).

Uso:  python3 android/build.py 3 3.0      (versionCode, versionName de 3 caracteres)
Firma: android/keystore.jks (alias "vale", clave "valentina"). Si no existe se crea.
"""
import os, struct, subprocess, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, 'android')
# versión: por defecto se lee de src/version.js (la misma que muestra el juego)
_vs = open(os.path.join(ROOT, 'src/version.js'), encoding='utf-8').read()
import re as _re
code = int(sys.argv[1]) if len(sys.argv) > 1 else int(_re.search(r"APP_CODE = (\d+)", _vs).group(1))
name = sys.argv[2] if len(sys.argv) > 2 else _re.search(r"APP_VERSION = '([^']+)'", _vs).group(1)
assert len(name) == 3, 'versionName debe tener 3 caracteres (ej. 2.0)'

man = bytearray(open(os.path.join(A, 'prebuilt/AndroidManifest.xml'), 'rb').read())
# nombre visible de la app: "Valentina" -> "Soy Vale" (misma cantidad de bytes; el paquete no cambia, así actualiza sin perder partidas)
_old = 'Valentina'.encode('utf-16-le'); _i = man.find(b'\x09\x00' + _old)
if _i >= 0:
    _new = 'Soy Vale'.encode('utf-16-le'); man[_i:_i + 2 + len(_old)] = b'\x08\x00' + _new + b'\x00\x00'
# versionCode: valor entero tipado en el offset 1216 (ver README)
sz, _, t, _v = struct.unpack('<HBBI', man[1216:1224])
assert sz == 8 and t == 0x10
man[1220:1224] = struct.pack('<I', code)
i = man.find('1.1'.encode('utf-16-le'))
if i < 0:
    raise SystemExit('No encontré versionName en el manifiesto')
man[i:i + 6] = name.encode('utf-16-le')

out_dir = os.path.join(ROOT, 'dist')
os.makedirs(out_dir, exist_ok=True)
apk = os.path.join(out_dir, f'Soy_Vale_{name}.apk')  # el nombre del archivo lleva la versión
if os.path.exists(apk):
    os.remove(apk)
with zipfile.ZipFile(apk, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('AndroidManifest.xml', bytes(man))
    z.write(os.path.join(A, 'prebuilt/classes.dex'), 'classes.dex')
    z.write(os.path.join(A, 'prebuilt/resources.arsc'), 'resources.arsc', compress_type=zipfile.ZIP_STORED)
    z.write(os.path.join(A, 'res/ic_launcher.png'), 'res/mipmap/ic_launcher.png', compress_type=zipfile.ZIP_STORED)
    g = os.path.join(ROOT, 'game')
    for dp, _, fs in os.walk(g):
        for f in sorted(fs):
            p = os.path.join(dp, f)
            z.write(p, 'assets/' + os.path.relpath(p, g).replace(os.sep, '/'))

ks = os.path.join(A, 'keystore.jks')
if not os.path.exists(ks):
    subprocess.check_call(['keytool', '-genkeypair', '-keystore', ks, '-alias', 'vale', '-keyalg', 'RSA',
                           '-keysize', '2048', '-validity', '10000', '-storepass', 'valentina',
                           '-keypass', 'valentina', '-dname', 'CN=Valentina Sobre Ruedas'])
subprocess.check_call(['jarsigner', '-keystore', ks, '-storepass', 'valentina', '-sigalg', 'SHA256withRSA',
                       '-digestalg', 'SHA-256', apk, 'vale'], stdout=subprocess.DEVNULL)
subprocess.check_call(['jarsigner', '-verify', apk], stdout=subprocess.DEVNULL)
print('OK', apk, os.path.getsize(apk), 'bytes  versionCode', code, 'versionName', name)
