#!/usr/bin/env python3
"""Build the two drop-in legal files for roidnet.com/links/ from the published pages.

    python3 tools/build-dropins.py [output_dir]

Writes:
    <output_dir>/app-privacy.html   -> upload as https://roidnet.com/links/app-privacy.html
    <output_dir>/app-terms.html     -> upload as https://roidnet.com/links/app-terms.html

Each file is self-contained: Arabic first (dir="rtl"), then English, one <style> block,
no fonts link, no images, no scripts. The only hrefs are mailto:, the provider pages
(Google, RevenueCat, Firebase) and links between the two files.

It reads the fleet pages straight from the repository - the checkout when run inside
one, the raw branch otherwise - so the drop-ins can never say something the published
pages do not say, and a rebuild straight after an edit carries that edit. Rebuild and re-upload after any change to
legal/apps/privacy/{en,ar}/index.html or legal/apps/terms/{en,ar}/index.html.

No token needed: roidnet-dashboard is a public repository.
"""
import html
import os
import re
import sys
import urllib.request

OWNER, REPO, BRANCH = 'RoidNet-Ai', 'roidnet-dashboard', 'main'
BASE = 'https://raw.githubusercontent.com/%s/%s/%s/' % (OWNER, REPO, BRANCH)

PRIVACY_FILE = 'app-privacy.html'
TERMS_FILE = 'app-terms.html'


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def fetch(path):
    # Read the checkout when the script runs inside the repository. Fetching from
    # raw.githubusercontent goes through a CDN that serves the previous version for
    # a few minutes after a push, so a rebuild straight after editing a page would
    # quietly produce the drop-in from before the edit - the one failure this tool
    # exists to prevent. The network is the fallback for running it outside a clone.
    local = os.path.join(ROOT, path)
    if os.path.isfile(local):
        return open(local, encoding='utf-8').read()
    with urllib.request.urlopen(BASE + path, timeout=45) as r:
        return r.read().decode('utf-8')


def body_of(page, marker=None):
    m = re.search(r'<main>(.*)</main>', page, re.S)
    if not m:
        sys.exit('No <main> in the fetched page; the page layout changed.')
    body = m.group(1)
    # drop the language/terms switch: the drop-in builds its own
    body = re.sub(r'<div class="switch">.*?</div>', '', body, count=1, flags=re.S)
    # The fleet page's app list stays in: the drop-in is the fleet policy, and a reader
    # looking for their app should find it named there.
    return body


def style_of(page):
    m = re.search(r'<style>(.*?)</style>', page, re.S)
    if not m:
        sys.exit('No <style> in the fetched page.')
    # a drop-in carries no external assets, so any <link> that found its way into the
    # style block is dropped rather than copied
    return re.sub(r'<link[^>]*>', '', m.group(1))


def relink(body, privacy_file, terms_file):
    body = body.replace('href="../terms/en/"', 'href="%s#english"' % terms_file)
    body = body.replace('href="../terms/ar/"', 'href="%s#arabic"' % terms_file)
    body = body.replace('href="../privacy/en/"', 'href="%s#english"' % privacy_file)
    body = body.replace('href="../privacy/ar/"', 'href="%s#arabic"' % privacy_file)
    return body


def bilingual(title, ar_body, en_body, other_file, other_ar, other_en, css):
    return """<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%s</title>
<style>%s
  section.ar { direction: rtl; text-align: right; }
  section.en { direction: ltr; text-align: left; margin-top: 54px; border-top: 2px solid var(--rule); padding-top: 30px; }
  section.ar h1, section.ar h2, section.ar h3 { text-align: right; }
</style>
</head>
<body>
<main>
<div class="switch"><a href="#arabic">العربية</a><a href="#english">English</a><a href="%s#arabic">%s</a><a href="%s#english">%s</a></div>
<section id="arabic" class="ar" lang="ar" dir="rtl">
%s
</section>
<section id="english" class="en" lang="en" dir="ltr">
%s
</section>
</main>
</body>
</html>
""" % (title, css, other_file, other_ar, other_file, other_en, ar_body, en_body)


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else '/downloads'
    os.makedirs(out, exist_ok=True)

    pe = fetch('legal/apps/privacy/en/index.html')
    pa = fetch('legal/apps/privacy/ar/index.html')
    te = fetch('legal/apps/terms/en/index.html')
    ta = fetch('legal/apps/terms/ar/index.html')
    css = style_of(pe)

    priv = bilingual('سياسة الخصوصية — تطبيقات RoidNet | Privacy Policy — RoidNet apps',
                     relink(body_of(pa, '<h2>التطبيقات المنشورة اليوم</h2>'), PRIVACY_FILE, TERMS_FILE),
                     relink(body_of(pe, '<h2>The apps published today</h2>'), PRIVACY_FILE, TERMS_FILE),
                     TERMS_FILE, 'شروط الاستخدام', 'Terms of Use', css)
    terms = bilingual('شروط الاستخدام — تطبيقات RoidNet | Terms of Use — RoidNet apps',
                      relink(body_of(ta), PRIVACY_FILE, TERMS_FILE),
                      relink(body_of(te), PRIVACY_FILE, TERMS_FILE),
                      PRIVACY_FILE, 'سياسة الخصوصية', 'Privacy Policy', css)

    for name, text in ((PRIVACY_FILE, priv), (TERMS_FILE, terms)):
        path = os.path.join(out, name)
        with open(path, 'w', encoding='utf-8') as fh:
            fh.write(text)
        checks = {
            'bytes': len(text),
            'operator': text.count('KUNUZ (RoidNet)'),
            'company form': text.count('Ltd') + text.count('Şti'),
            'external assets': text.count('fonts.googleapis') + text.count('<img') + text.count('<script'),
            'arabic section': text.count('<section id="arabic"'),
            'english section': text.count('<section id="english"'),
        }
        print(path, checks)
        if checks['company form'] or checks['external assets'] or not checks['arabic section'] or not checks['english section']:
            sys.exit('Check failed for %s: %r' % (path, checks))


if __name__ == '__main__':
    main()
