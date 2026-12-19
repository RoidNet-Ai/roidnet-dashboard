#!/usr/bin/env python3
"""Generate the four legal pages for ONE RoidNet app and publish them.

    python3 tools/per-app-legal.py <app_id>

<app_id> is the repo id under RoidNet-Ai (also the URL segment). It publishes:

    legal/apps/<app_id>/privacy/en/index.html
    legal/apps/<app_id>/privacy/ar/index.html
    legal/apps/<app_id>/terms/en/index.html
    legal/apps/<app_id>/terms/ar/index.html

The bodies are taken from the fleet pages already published in this repo, so the
per-app page can never drift from the fleet text. Only the parts that must be
per-app are rewritten: the page title, the H1, the first line naming the app and
its package, the language/terms links, and the closing pointer to the fleet page.

Run this BEFORE adding a store listing for an app that is not yet on the fleet
page. A listing must never point at a page that does not name its app: Play has
rejected that four times ("policy must name the app or legal entity").

Requires: a GitHub fine-grained token for RoidNet-Ai with Contents write, read
from the vault item "GitHub token RoidNet-Ai" (tools vault write-file).
"""
import base64, hashlib, html, json, os, re, sys, urllib.error, urllib.request

OWNER, REPO = 'RoidNet-Ai', 'roidnet-dashboard'
TOKEN_PATH = '/home/sandbox/.vault/github-token-roidnet-ai-bcab37/password'
FLEET = 'https://roidnet-ai.github.io/roidnet-dashboard/legal/apps'


def token():
    if os.path.exists(TOKEN_PATH):
        return open(TOKEN_PATH).read().strip()
    sys.exit('No token file. Run: tools vault write-file --name "GitHub token RoidNet-Ai" --key password --return-channel app_chat')


def api(method, path, body=None):
    url = 'https://api.github.com/repos/%s/%s%s' % (OWNER, REPO, path)
    data = json.dumps(body).encode() if body else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        'Authorization': 'token ' + token(), 'User-Agent': 'per-app-legal',
        'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=45) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        return {'error': e.code, 'body': e.read().decode('utf-8', 'replace')[:300]}


def raw(path):
    req = urllib.request.Request('https://raw.githubusercontent.com/%s/%s/main/%s' % (OWNER, REPO, path),
                                 headers={'Authorization': 'token ' + token(), 'User-Agent': 'per-app-legal'})
    with urllib.request.urlopen(req, timeout=45) as r:
        return r.read().decode('utf-8')


def blobsha(text):
    b = text.encode()
    return hashlib.sha1(b'blob %d\x00' % len(b) + b).hexdigest()


def put(path, text, message):
    cur = api('GET', '/contents/' + path)
    sha = cur.get('sha') if isinstance(cur, dict) else None
    if sha and sha == blobsha(text):
        return path, 'unchanged'
    body = {'message': message, 'content': base64.b64encode(text.encode()).decode()}
    if sha:
        body['sha'] = sha
    r = api('PUT', '/contents/' + path, body)
    if isinstance(r, dict) and r.get('error') == 422 and 'sha' in str(r.get('body', '')):
        cur = api('GET', '/contents/' + path)
        if isinstance(cur, dict) and cur.get('sha'):
            body['sha'] = cur['sha']
            r = api('PUT', '/contents/' + path, body)
    return path, ('ok' if r.get('content') else r)


def main_body(page_html):
    """The <main> content of a published fleet page, without the app list."""
    m = re.search(r'<main>(.*)</main>', page_html, re.S)
    body = m.group(1)
    for marker in ('<h2>The apps published today</h2>', '<h2>التطبيقات المنشورة اليوم</h2>'):
        i = body.find(marker)
        if i > 0:
            body = body[:i]
    return body


def head_parts(page_html):
    css = re.search(r'<style>(.*?)</style>', page_html, re.S).group(1)
    fonts = ''.join(re.findall(r'<link[^>]+fonts\.(?:googleapis|gstatic)[^>]*>', page_html))
    return fonts, css


def wrap(lang, title, body, fonts, css):
    d = 'rtl' if lang == 'ar' else 'ltr'
    return ('<!doctype html>\n<html lang="%s" dir="%s">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n%s\n'
            '<style>%s</style>\n</head>\n<body>\n<main>\n%s\n</main>\n</body>\n</html>\n'
            % (lang, d, html.escape(title), fonts, css, body))


def sub1(s, old, new):
    if old not in s:
        sys.exit('Template changed: could not find %r' % old[:60])
    return s.replace(old, new, 1)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    app_id = sys.argv[1]

    pe = raw('legal/apps/privacy/en/index.html')
    pa = raw('legal/apps/privacy/ar/index.html')
    te = raw('legal/apps/terms/en/index.html')
    ta = raw('legal/apps/terms/ar/index.html')
    fonts, css = head_parts(pe)

    # The app's own name, read from its app_config.dart; the store name is the
    # fallback, the package is the last resort.
    name_en = name_ar = ''
    for p in ('lib/core/config/app_config.dart',):
        try:
            s = raw('%s/%s' % (app_id, p))
        except Exception:
            continue
        en = re.search(r"appNameEn\s*=\s*'([^']+)'", s)
        ar = re.search(r"appNameAr\s*=\s*'([^']+)'", s)
        if en:
            name_en = en.group(1)
            name_ar = ar.group(1) if ar else ''
            break
    try:
        pub = raw('%s/pubspec.yaml' % app_id)
        pkg = re.search(r'^name:\s*(\S+)', pub, re.M).group(1)
    except Exception:
        pkg = app_id
    if not name_en:
        name_en = app_id
    if not name_ar:
        name_ar = name_en

    files = {}

    b = main_body(pe)
    b = sub1(b, '<h1>Privacy Policy — RoidNet apps</h1>', '<h1>Privacy Policy — %s</h1>' % html.escape(name_en))
    b = sub1(b, '<p class="meta">Effective 19 December 2026 &middot; Last updated 19 December 2026</p>',
             '<p class="meta">This policy is for <strong>%s</strong> (<code>%s</code>), published by RoidNet. '
             'Effective 19 December 2026 &middot; Last updated 19 December 2026</p>' % (html.escape(name_en), html.escape(pkg)))
    b = re.sub(r'<div class="switch">.*?</div>',
               '<div class="switch"><a href="../ar/">العربية</a><a href="../../terms/en/">Terms of Use</a>'
               '<a href="%s/privacy/en/">All RoidNet apps</a></div>' % FLEET, b, count=1, flags=re.S)
    b += ('\n<p class="meta">This is the policy for %s alone. The policy covering every RoidNet app, and the list of '
          'them, is at <a href="%s/privacy/en/">%s/privacy/en</a>.</p>' % (html.escape(name_en), FLEET, FLEET))
    files['privacy/en'] = wrap('en', 'Privacy Policy — %s' % name_en, b, fonts, css)

    b = main_body(pa)
    b = sub1(b, '<h1>سياسة الخصوصية — تطبيقات RoidNet</h1>', '<h1>سياسة الخصوصية — %s</h1>' % html.escape(name_ar))
    b = re.sub(r'<p class="meta">تاريخ السريان:[^<]*</p>',
               '<p class="meta">هذه السياسة خاصة بـ<strong>%s</strong> (<code>%s</code>)، ويصدرها RoidNet. '
               'تاريخ السريان: 19 كانون الأول (ديسمبر) 2026 &middot; آخر تحديث: 19 كانون الأول (ديسمبر) 2026</p>'
               % (html.escape(name_ar), html.escape(pkg)), b, count=1)
    b = re.sub(r'<div class="switch">.*?</div>',
               '<div class="switch"><a href="../en/">English</a><a href="../../terms/ar/">شروط الاستخدام</a>'
               '<a href="%s/privacy/ar/">كل تطبيقات RoidNet</a></div>' % FLEET, b, count=1, flags=re.S)
    b += ('\n<p class="meta">هذه سياسة %s وحده. والسياسة التي تشمل كل تطبيق لـ RoidNet وقائمتها على '
          '<a href="%s/privacy/ar/">%s/privacy/ar</a>.</p>' % (html.escape(name_ar), FLEET, FLEET))
    files['privacy/ar'] = wrap('ar', 'سياسة الخصوصية — %s' % name_ar, b, fonts, css)

    b = main_body(te)
    b = sub1(b, '<h1>Terms of Use — RoidNet apps</h1>', '<h1>Terms of Use — %s</h1>' % html.escape(name_en))
    b = sub1(b, '<p class="meta">Effective 19 December 2026 &middot; Last updated 19 December 2026</p>',
             '<p class="meta">These terms are for <strong>%s</strong> (<code>%s</code>), published by RoidNet. '
             'Effective 19 December 2026 &middot; Last updated 19 December 2026</p>' % (html.escape(name_en), html.escape(pkg)))
    b = re.sub(r'<div class="switch">.*?</div>',
               '<div class="switch"><a href="../ar/">العربية</a><a href="../../privacy/en/">Privacy Policy</a>'
               '<a href="%s/terms/en/">All RoidNet apps</a></div>' % FLEET, b, count=1, flags=re.S)
    b = b.replace('href="../privacy/en/"', 'href="../../privacy/en/"')
    files['terms/en'] = wrap('en', 'Terms of Use — %s' % name_en, b, fonts, css)

    b = main_body(ta)
    b = sub1(b, '<h1>شروط الاستخدام — تطبيقات RoidNet</h1>', '<h1>شروط الاستخدام — %s</h1>' % html.escape(name_ar))
    b = re.sub(r'<p class="meta">تاريخ السريان:[^<]*</p>',
               '<p class="meta">هذه الشروط خاصة بـ<strong>%s</strong> (<code>%s</code>)، ويصدرها RoidNet. '
               'تاريخ السريان: 19 كانون الأول (ديسمبر) 2026 &middot; آخر تحديث: 19 كانون الأول (ديسمبر) 2026</p>'
               % (html.escape(name_ar), html.escape(pkg)), b, count=1)
    b = re.sub(r'<div class="switch">.*?</div>',
               '<div class="switch"><a href="../en/">English</a><a href="../../privacy/ar/">سياسة الخصوصية</a>'
               '<a href="%s/terms/ar/">كل تطبيقات RoidNet</a></div>' % FLEET, b, count=1, flags=re.S)
    b = b.replace('href="../privacy/ar/"', 'href="../../privacy/ar/"')
    files['terms/ar'] = wrap('ar', 'شروط الاستخدام — %s' % name_ar, b, fonts, css)

    print('app:', name_en, '/', name_ar, '| package:', pkg)
    for rel, text in files.items():
        path = 'legal/apps/%s/%s/index.html' % (app_id, rel)
        print(put(path, text, 'Per-app legal pages: %s (%s)' % (name_en, pkg)))
    print('URLs:')
    for rel in ('privacy/en', 'privacy/ar', 'terms/en', 'terms/ar'):
        print('  %s/%s/%s/' % (FLEET, app_id, rel))


if __name__ == '__main__':
    main()
