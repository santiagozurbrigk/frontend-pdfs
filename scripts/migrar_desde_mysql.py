"""Genera SQL para cargar en Supabase el export de MySQL del sistema viejo de PDFs.
Idempotente: se puede volver a correr el día del cambio para traer usuarios y pedidos nuevos.
Uso: python3 -I migrar_desde_mysql.py <export-pdfs.json.gz> <carpeta_salida>
"""
import gzip, json, os, sys, unicodedata, uuid, urllib.parse

NS = uuid.UUID('3c1d7f52-9a0b-4e61-8d2f-5b7e1a9c4d20')
ESTADOS = {'pendiente': 'pendiente', 'en_proceso': 'en_proceso', 'listo_para_retirar': 'listo', 'retirado': 'entregado'}
MAX_BYTES = 900_000

def q(s):
    return 'null' if s is None else "'" + str(s).replace("'", "''") + "'"

def j(o):
    return q(json.dumps(o, ensure_ascii=False)) + '::jsonb'

def ts(s):  # MySQL guarda la hora de Argentina sin zona
    return f"({q(s)}::timestamp at time zone 'America/Argentina/Buenos_Aires')" if s else 'now()'

def uid(legacy):
    return str(uuid.uuid5(NS, str(legacy)))

def chunks(out, prefix, header, rows, footer):
    n, buf, size = 0, [], 0
    def flush():
        nonlocal n, buf, size
        if buf:
            n += 1
            open(os.path.join(out, f'{prefix}_{n:02d}.sql'), 'w').write(header + ',\n'.join(buf) + footer + ';\n')
        buf, size = [], 0
    for r in rows:
        if size + len(r) > MAX_BYTES: flush()
        buf.append(r); size += len(r)
    flush()

def nombre_archivo(url):
    base = urllib.parse.unquote(url.rsplit('/', 1)[-1])
    pre, _, resto = base.partition('-')  # el sistema viejo antepone "<timestamp>-"
    nombre = resto if pre.isdigit() and resto else base
    if ' ' not in nombre: nombre = nombre.replace('+', ' ')  # S3 guardó los espacios como "+"
    nombre = nombre.replace('Ã_', 'í')  # el sistema viejo cambió el byte de la "í" por "_"
    for _ in range(3):  # el sistema viejo guardó UTF-8 leído como Latin-1 ("MÃ³dulo"), a veces dos veces
        try: nombre = nombre.encode('latin1').decode('utf8')
        except (UnicodeEncodeError, UnicodeDecodeError): break
    for mal, bien in (('Ã¡', 'á'), ('Ã©', 'é'), ('Ã\xad', 'í'), ('Ã³', 'ó'), ('Ãº', 'ú'), ('Ã±', 'ñ'), ('Â°', '°')):
        nombre = nombre.replace(mal, bien)  # nombres que mezclan letras bien y mal codificadas
    return unicodedata.normalize('NFC', nombre)

def main(src, out):
    os.makedirs(out, exist_ok=True)
    t = json.load(gzip.open(src))['tables']
    usuarios = [u for u in t['usuarios']['rows'] if (u['email'] or '').strip()]
    validos = {u['id'] for u in usuarios}

    urows, irows, roles = [], [], []
    for u in usuarios:
        id_, email = uid(u['id']), u['email'].strip().lower()
        meta = {'nombre': (u['nombre'] or '').strip(), 'telefono': (u['telefono'] or '').strip()}
        app = {'provider': 'email', 'providers': ['email'], 'legacy_id': u['id']}
        urows.append(f"('00000000-0000-0000-0000-000000000000','{id_}','authenticated','authenticated',{q(email)},{q(u['password'])},"
                     f"{ts(u['createdAt'])},{j(app)},{j(meta)},{ts(u['createdAt'])},now(),'','','','','','','','',false,false)")
        irows.append(f"('{id_}','{id_}',{j({'sub': id_, 'email': email, 'email_verified': True})},'email',{ts(u['createdAt'])},now())")
        if u['rol'] in ('admin', 'empleado'): roles.append((id_, u['rol']))

    chunks(out, '10_usuarios',
        'insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,'
        'raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change,'
        'email_change_token_current,phone_change,phone_change_token,reauthentication_token,is_sso_user,is_anonymous) values\n',
        urows, '\non conflict (id) do update set encrypted_password = excluded.encrypted_password, email = excluded.email')
    chunks(out, '11_identidades', 'insert into auth.identities (provider_id,user_id,identity_data,provider,created_at,updated_at) values\n',
           irows, '\non conflict (provider_id, provider) do nothing')
    with open(os.path.join(out, '12_perfiles.sql'), 'w') as f:
        f.write("update public.profiles p set nombre = u.raw_user_meta_data->>'nombre', telefono = u.raw_user_meta_data->>'telefono',\n"
                "  email = u.email, legacy_id = (u.raw_app_meta_data->>'legacy_id')::int\n"
                "from auth.users u where u.id = p.id and u.raw_app_meta_data ? 'legacy_id';\n")
        for id_, r in roles: f.write(f"update public.profiles set rol = '{r}' where id = '{id_}';\n")

    orows, frows = [], []
    for p in t['pedidos']['rows']:
        if p['usuario_id'] not in validos: continue
        estado = ESTADOS.get(p['estado'], 'pendiente')
        acabado = p['acabado'] if p['acabado'] in ('anillado', 'abrochado', 'sin_acabado') else 'abrochado'
        cambio = ts(p['updatedAt'])
        listo = cambio if estado in ('listo', 'entregado') else 'null'
        orows.append(f"({p['id']},{p['id']},'{uid(p['usuario_id'])}','{estado}',{q(p['tipo_impresion'])},{q(acabado)},{max(p['copias'], 1)},"
                     f"{max(p['num_paginas'], 1)},{p['precio_total']},{q((p['observaciones'] or '').strip())},{ts(p['createdAt'])},"
                     f"{listo},{f'greatest({listo}::timestamptz, now())' if estado == 'listo' else 'null::timestamptz'} + interval '30 days',"
                     f"{cambio if estado == 'entregado' else 'null'})")
        for url in [a.strip() for a in (p['archivo'] or '').split(',') if a.strip()]:
            frows.append(f"({p['id']},{q(nombre_archivo(url))},{q(url)})")

    chunks(out, '20_pedidos',
        'insert into public.orders (legacy_id,numero,user_id,estado,tipo_impresion,acabado,copias,paginas,total,observaciones,'
        'created_at,listo_at,vence_at,entregado_at) values\n', orows,
        '\non conflict (legacy_id) do update set estado = excluded.estado, listo_at = excluded.listo_at, vence_at = excluded.vence_at, '
        'entregado_at = excluded.entregado_at')
    chunks(out, '21_archivos',
        'insert into public.order_files (order_id, nombre, url)\nselect o.id, x.nombre, x.url from (values\n', frows,
        '\n) as x(legacy, nombre, url) join public.orders o on o.legacy_id = x.legacy\n'
        'where not exists (select 1 from public.order_files f where f.order_id = o.id and f.url = x.url)')

    precios = {r['tipo']: r['precio'] for r in t['precios']['rows']}
    fact = [f"({q(r['fecha'])},{r['monto']})" for r in t['facturacion_diaria']['rows']]
    with open(os.path.join(out, '30_precios_y_facturacion.sql'), 'w') as f:
        for k in ('simple_faz', 'doble_faz', 'doble_faz_2pag', 'anillado'):
            if k in precios: f.write(f"update public.precios set valor = {precios[k]} where clave = '{k}';\n")
        if fact:
            f.write('insert into public.facturacion_historica (fecha, monto) values\n' + ',\n'.join(fact) +
                    '\non conflict (fecha) do update set monto = excluded.monto;\n')
        f.write("select setval('public.order_number_seq', (select max(numero) from public.orders));\n")
    print(f'usuarios: {len(urows)} (de {len(t["usuarios"]["rows"])}), personal: {[r for _, r in roles]}')
    print(f'pedidos: {len(orows)}, archivos: {len(frows)}, días de facturación: {len(fact)}')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
