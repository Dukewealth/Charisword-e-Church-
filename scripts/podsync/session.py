#!/usr/bin/env python3
"""Generate a Telethon StringSession for TELEGRAM_SESSION (run once, interactively or headless).

Env: TELEGRAM_API_ID, TELEGRAM_API_HASH, TELEGRAM_PHONE (+233...)
Code: read from TELEGRAM_CODE, else polled from the file in TELEGRAM_CODE_FILE (write the code into it when it arrives), else stdin.
2FA password (if enabled): TELEGRAM_PASSWORD, else TELEGRAM_PASSWORD_FILE, else prompted.
Output: the session string is written to TELEGRAM_SESSION_OUT (default ./telegram_session.txt, mode 600), never printed.
"""
import os, sys, time, asyncio, getpass
from common import env
def wait_value(var, file_var, prompt, secret=False):
    if os.environ.get(var): return os.environ[var].strip()
    f = os.environ.get(file_var)
    if f:
        print(f'waiting for {prompt} in {f} ...', flush=True)
        for _ in range(600):
            if os.path.exists(f) and open(f).read().strip():
                v = open(f).read().strip(); os.unlink(f); return v
            time.sleep(1)
        raise SystemExit(f'timed out waiting for {prompt}')
    return (getpass.getpass if secret else input)(prompt + ': ').strip()
async def main():
    from telethon import TelegramClient
    from telethon.sessions import StringSession
    from telethon.errors import SessionPasswordNeededError
    c = TelegramClient(StringSession(), int(env('TELEGRAM_API_ID')), env('TELEGRAM_API_HASH'))
    await c.connect(); phone = env('TELEGRAM_PHONE')
    sent = await c.send_code_request(phone); print('login code sent via Telegram', flush=True)
    code = wait_value('TELEGRAM_CODE', 'TELEGRAM_CODE_FILE', 'login code')
    try: await c.sign_in(phone=phone, code=code, phone_code_hash=sent.phone_code_hash)
    except SessionPasswordNeededError:
        await c.sign_in(password=wait_value('TELEGRAM_PASSWORD', 'TELEGRAM_PASSWORD_FILE', '2FA password', True))
    me = await c.get_me(); out = os.environ.get('TELEGRAM_SESSION_OUT', 'telegram_session.txt')
    fd = os.open(out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600); os.write(fd, c.session.save().encode()); os.close(fd)
    ch = await c.get_entity('cwaudiohub'); print(f'signed in as id {me.id}; channel "{ch.title}" reachable; session saved to {out}')
    await c.disconnect()
asyncio.run(main())
