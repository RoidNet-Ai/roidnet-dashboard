#!/usr/bin/env python3
"""Generate the Play data-safety prose in apps/data/<app>.json from apps/data-safety/<app>.csv.

The CSV is the machine-readable answer set that is actually submitted to Play.
The prose in `forms.data` is what a person reads when filling the form, so the
two must say the same thing. They drifted once: the CSV declared purchase
history as collected AND shared and answered the deletion question No, while the
prose said "collected and not shared" and described a deletion request by email.
This script makes the prose a function of the CSV so it cannot drift again.

Run: python3 tools/data_safety_prose.py [--check]
  --check   report differences without writing (exit 1 if any file would change)
"""
import csv, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'apps', 'data')
SAFETY = os.path.join(ROOT, 'apps', 'data-safety')

# The data types this fleet declares, with the Arabic label the prose uses and
# the processor that receives the data when it is shared.
# (label, processor, feminine) - the Arabic verb agrees with the label.
TYPES = {
    'PSL_DEVICE_ID': ('معرّفات الجهاز أو غيرها', 'Google AdMob', True),
    'PSL_PURCHASE_HISTORY': ('سجل المشتريات', 'RevenueCat', False),
}
PURPOSES = {
    'PSL_ADVERTISING': 'الإعلان',
    'PSL_APP_FUNCTIONALITY': 'وظائف التطبيق',
    'PSL_ANALYTICS': 'التحليلات',
    'PSL_PERSONALIZATION': 'التخصيص',
    'PSL_FRAUD_PREVENTION_SECURITY': 'منع الاحتيال والأمن',
    'PSL_ACCOUNT_MANAGEMENT': 'إدارة الحساب',
    'PSL_DEVELOPER_COMMUNICATIONS': 'التواصل مع المطوّر',
}
# The deletion question carries three rows in the CSV: DATA_DELETION_YES,
# DATA_DELETION_NO and DATA_DELETION_NO_AUTO_DELETED ("no, but the data is
# deleted automatically within a set period"). Only the ticked row is the
# answer - the other two sit there with an empty value. A parser that reads the
# last deletion row instead of the true one concludes NO_AUTO_DELETED, which is
# a different promise to Play, so read_answers() below requires val == 'true'.
DELETION_NO = ('حذف البيانات',
               'حذف البيانات: لا - لا حساب ولا خادم، والبيانات على الجهاز ويحذفها حذف التطبيق (هذا جواب النموذج)')
ENCRYPTED = ('التشفير أثناء النقل', 'التشفير أثناء النقل: نعم')


def read_answers(path):
    """Return {type: {'collected': bool, 'shared': bool, 'purposes': [..]}} plus flags."""
    answers, flags = {}, {}
    with open(path, newline='', encoding='utf-8') as fh:
        for row in csv.reader(fh):
            if len(row) < 3:
                continue
            q, rid, val = row[0], row[1], row[2].strip().lower()
            if q.startswith('PSL_DATA_TYPES_') and val == 'true':
                answers.setdefault(rid, {'collected': False, 'shared': False, 'purposes': []})
                answers[rid]['collected'] = True
            elif q.startswith('PSL_DATA_USAGE_RESPONSES:'):
                parts = q.split(':')
                if len(parts) < 3:
                    continue
                ty = parts[1]
                answers.setdefault(ty, {'collected': False, 'shared': False, 'purposes': []})
                if rid == 'PSL_DATA_USAGE_ONLY_COLLECTED' and val == 'true':
                    answers[ty]['collected'] = True
                elif rid == 'PSL_DATA_USAGE_ONLY_SHARED' and val == 'true':
                    answers[ty]['shared'] = True
                elif parts[2] in ('DATA_USAGE_COLLECTION_PURPOSE', 'DATA_USAGE_SHARING_PURPOSE') and val == 'true':
                    if rid in PURPOSES and rid not in answers[ty]['purposes']:
                        answers[ty]['purposes'].append(rid)
            elif q == 'PSL_DATA_COLLECTION_ENCRYPTED_IN_TRANSIT':
                flags['encrypted'] = (val == 'true')
            elif q == 'PSL_SUPPORT_DATA_DELETION_BY_USER' and val == 'true':
                flags['deletion'] = rid
    return answers, flags


def type_line(ty, rec):
    label, processor, feminine = TYPES[ty]
    purposes = ' و'.join(PURPOSES[p] for p in rec['purposes'] if p in PURPOSES) or 'وظائف التطبيق'
    if feminine:
        both = 'تُجمع وتُشارك مع أطراف ثالثة (%s)' % processor
        only = 'تُجمع ولا تُشارك'
        shared = 'تُشارك ولا تُجمع'
    else:
        both = 'يُجمع ويُشارك مع طرف ثالث (%s)' % processor
        only = 'يُجمع ولا يُشارك'
        shared = 'يُشارك ولا يُجمع'
    if rec['collected'] and rec['shared']:
        return '%s: %s، لغرض %s' % (label, both, purposes)
    if rec['collected']:
        return '%s: %s، لغرض %s' % (label, only, purposes)
    if rec['shared']:
        return '%s: %s، لغرض %s' % (label, shared, purposes)
    return None


LINE_RE = re.compile(r'"(%s|%s):[^"]*"' % ('|'.join(re.escape(t[0]) for t in TYPES.values()),
                                           'حذف البيانات|التشفير أثناء النقل'))


def regenerate(app_id, check=False):
    csv_path = os.path.join(SAFETY, app_id + '.csv')
    json_path = os.path.join(DATA, app_id + '.json')
    if not (os.path.exists(csv_path) and os.path.exists(json_path)):
        return None
    doc = json.load(open(json_path, encoding='utf-8'))
    if not (isinstance(doc.get('forms'), dict) and isinstance(doc['forms'].get('data'), list)):
        return 'no forms.data'
    answers, flags = read_answers(csv_path)
    wanted = {}
    for ty in TYPES:
        if ty in answers:
            line = type_line(ty, answers[ty])
            if line:
                wanted[TYPES[ty][0]] = line
    if flags.get('deletion') == 'DATA_DELETION_NO':
        wanted[DELETION_NO[0]] = DELETION_NO[1]
    if flags.get('encrypted'):
        wanted[ENCRYPTED[0]] = ENCRYPTED[1]

    raw = open(json_path, encoding='utf-8').read()
    changed = []

    def sub(m):
        label = m.group(1)
        if label in wanted and m.group(0) != json.dumps(wanted[label], ensure_ascii=False):
            changed.append(label)
            return json.dumps(wanted[label], ensure_ascii=False)
        return m.group(0)

    new = LINE_RE.sub(sub, raw)
    if not changed:
        return []
    if check:
        return changed
    json.loads(new)  # refuse to write invalid JSON
    open(json_path, 'w', encoding='utf-8').write(new)
    return changed


def main():
    check = '--check' in sys.argv
    ids = sorted(f[:-4] for f in os.listdir(SAFETY) if f.endswith('.csv'))
    touched, skipped = 0, []
    for app_id in ids:
        res = regenerate(app_id, check=check)
        if res is None or res == 'no forms.data':
            skipped.append(app_id)
            continue
        if res:
            touched += 1
            print(('would change ' if check else 'changed ') + app_id + ': ' + ', '.join(sorted(set(res))))
    print('%d %s, %d without a forms.data block' % (touched, 'to change' if check else 'changed', len(skipped)))
    if check and touched:
        sys.exit(1)


if __name__ == '__main__':
    main()
