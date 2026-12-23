#!/usr/bin/env python3
"""Drop the repositories that are not apps from apps/data/all.json.

The org holds apps and the tooling that builds, audits and documents them, and a
rebuild from the org cannot tell them apart by name. It can tell them apart by
what they are, so this filter asks three questions of every entry and keeps only
the ones that answer like an app:

1. Does it have a package id? A repository with no package id is not an app -
   the dashboard, the workflows, the audit tools, the skills repo.
2. Is its package id shaped like an Android applicationId? A package id with a
   capital letter or a hyphen in it was synthesised from a repository name, not
   read out of an app. Only those entries are then asked whether the repository
   holds a Flutter project (pubspec.yaml), so a rebuild costs a handful of API
   calls rather than one per app - and a real app whose id merely looks odd
   (uniprep-mx has a pubspec) stays.
3. Where two entries claim the same package id, the app is the entry whose id
   matches the last segment of that package; the other is a library it shares.
   `engine` carries rentledger's package id and is the engine, not an app. An
   entry whose own id appears inside the package id it claims is kept, because
   then it is the same app under a second name (`pregnancytracker` and
   `pregnancytrackerdaybydaycalculator`), not a library borrowing it.

Do not simplify rule 3 into "the first entry wins" or "the shorter name wins".
The first version of this filter dropped every sharer, which took `pregnancytracker`
out of the inventory - a real app, sharing a package id with
`pregnancytrackerdaybydaycalculator`. The test that keeps it is whether the entry's
own name appears inside the package id it claims: it does, so the pair stays, while
`engine`, whose name appears nowhere in rentledger's package id, goes. That is the
whole difference between dropping a library and dropping an app.

The rule is derived rather than a list of names on purpose: the next tooling
repository is not in anybody's list, and a list of eleven names would have to
become a list of twelve by hand.

Run: python3 tools/inventory_filter.py [--check]
  --check   report what would go without writing (exit 1 if anything would go)
"""
import json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALL = os.path.join(ROOT, 'apps', 'data', 'all.json')
API = 'https://api.github.com/repos/RoidNet-Ai/%s/contents/pubspec.yaml'


def token():
    for env in ('GITHUB_TOKEN', 'GH_TOKEN'):
        if os.environ.get(env):
            return os.environ[env]
    try:
        import subprocess
        url = subprocess.run(['git', '-C', ROOT, 'remote', 'get-url', 'origin'],
                             capture_output=True, text=True).stdout
        m = re.search(r'x-access-token:([^@]*)@', url)
        return m.group(1) if m else ''
    except Exception:
        return ''


def has_pubspec(app_id, tok):
    req = urllib.request.Request(API % app_id)
    if tok:
        req.add_header('Authorization', 'token %s' % tok)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status == 200
    except urllib.error.HTTPError as e:
        return e.code != 404


def classify(entries):
    """Return (kept, dropped) where dropped maps id -> reason."""
    dropped, kept = {}, []
    by_package = {}
    for a in entries:
        pkg = (a.get('package') or '').strip()
        if pkg:
            by_package.setdefault(pkg, []).append(a)
    # rule 3 first: a shared package id belongs to the entry it is named after
    shared = {p: v for p, v in by_package.items() if len(v) > 1}
    for pkg, group in shared.items():
        tail = pkg.rsplit('.', 1)[-1]
        owner = [a for a in group if a['id'] == tail]
        for a in group:
            if owner and a is not owner[0] and a['id'] not in pkg:
                dropped[a['id']] = 'shares package %s with %s' % (pkg, owner[0]['id'])
    valid = re.compile(r'^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$')
    tok = token()
    for a in entries:
        if a['id'] in dropped:
            continue
        pkg = (a.get('package') or '').strip()
        if not pkg:
            dropped[a['id']] = 'no package id'
            continue
        if not valid.match(pkg) and not has_pubspec(a['id'], tok):
            dropped[a['id']] = 'no pubspec.yaml in the repository'
            continue
        kept.append(a)
    return kept, dropped


def main():
    check = '--check' in sys.argv
    entries = json.load(open(ALL, encoding='utf-8'))
    kept, dropped = classify(entries)
    for k in sorted(dropped):
        print('drop %-32s %s' % (k, dropped[k]))
    print('%d entries -> %d apps (%d repositories are not apps)' %
          (len(entries), len(kept), len(dropped)))
    if check:
        sys.exit(1 if dropped else 0)
    if dropped:
        json.dump(kept, open(ALL, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        open(ALL, 'a').write('\n')


if __name__ == '__main__':
    main()
