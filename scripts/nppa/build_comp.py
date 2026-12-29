import json, re

rows = json.load(open('/workspace/medsaver-nppa/raw.json'))
# add missing NLEM 2011 row 1 (serial sits above header cutoff)
if not any(r['source']=='nlem2011' and r['sl']==1 for r in rows):
    rows.append(dict(source='nlem2011', page=3, sl=1, medicine='Acetyl Salicylic Acid', dosage='Tablet 300mg', unit='1 Tablet', price='0.28', so='1488(E)', date='27-03-2025'))

FORM_WORDS = r"(tablets?|capsules?|injection|liquid|syrup|drops|ointment|cream|gel|lotion|suspension|solution|powder|inhalation|suppository|sachet|granules|lozenge|pessary|enema|mdi|dpi|modified|release|oral|dry|dispersible|enteric|coated|chewable|effervescent|respirator|infusion|for|of|pack|combi|as|licensed|topical|forms|sub-lingual|sr|er|mr|vaginal|nasal|eye|ear|and|with|in|the|spray|rotacaps?|respules?|transcaps?|elixir|paint|jelly|paste|shampoo|soap|patch|implant|p)\b"

def clean(s):
    s = s.replace('\u2013','-').replace('\u2014','-')
    s = re.sub(r'\bD\s+ispersible', 'Dispersible', s)
    s = re.sub(r'(\d)m\s+g\b', r'\1mg', s)
    s = re.sub(r'(\d)\s*m\s+l\b', r'\1ml', s, flags=re.I)
    return re.sub(r'\s+', ' ', s).strip()

STRENGTH = r"\d+(?:\.\d+)?\s*(?:%|mg|mcg|µg|ug|g|gm|iu|lac units|units|million units|mu)\b(?:\s*/\s*(?:\d+(?:\.\d+)?\s*)?(?:ml|g|dose|vial))?"

def split_molecules(med):
    med = clean(med)
    m = re.search(r'\[(.+)\]', med)
    if m and '+' in m.group(1):
        med = m.group(1)
    med = re.sub(r'\*+$', '', med).strip()
    med = re.sub(r'\((?:Mesalazine/Mesalamine|Vitamin\s*C|for nicotine replacement therapy|conventional)\)', ' ', med, flags=re.I)
    parts = re.split(r'\s*\+\s*', med)
    out = []
    for p in parts:
        lab = None
        lm = re.search(r'\(([A-Ca-c])\)', p)
        if lm: lab = lm.group(1).upper()
        name = re.sub(r'\([A-Ca-c]\)', ' ', p)
        name = re.sub(r'\s+', ' ', name).strip(' -*,')
        if name: out.append((name, lab))
    return out

def dosage_strengths(dose):
    d = clean(dose)
    d = re.sub(r'\b\d+\s*(?:Metered|Combi|Tablets?)\b(?!\s*(?:mg|mcg))', ' ', d, flags=re.I)  # stray unit counts
    # remove pack volumes like (2ML), (100 ML), 1000ml when they are container sizes not strengths
    return d

def build(row):
    med = row['medicine']; dose = clean(row['dosage'] + ' ' + row['unit'])
    mols = split_molecules(med)
    d = dosage_strengths(dose)
    pieces = []
    if len(mols) == 1:
        # strength(s) from dosage
        st = ''
        # ratio strengths first
        m = re.search(r'(\d+(?:\.\d+)?)\s*(mg|mcg|µg|ug|g|gm|iu|%)\s*(?:/\s*(\d+(?:\.\d+)?\s*)?(ml|g|dose))?', d, re.I)
        if m:
            st = m.group(0)
        elif re.search(r'\((\d+)\s*IU\)', d, re.I):
            st = re.search(r'\((\d+)\s*IU\)', d, re.I).group(1) + ' IU'
        pieces.append(f"{mols[0][0]} {st}".strip())
    else:
        labels = {lab: name for name, lab in mols if lab}
        if labels and re.search(r'\([A-Ca-c]\)', d):
            # find strength preceding each label
            found = {}
            for sm in re.finditer(r'(' + STRENGTH + r')[^()+]*?\(([A-Ca-c])\)', d, re.I):
                found.setdefault(sm.group(len(sm.groups())).upper(), sm.group(1))
            # special: lignocaine adrenaline "1:200000 (5 mcg/mL)(B)"
            for name, lab in mols:
                st = found.get(lab, '') if lab else ''
                pieces.append(f"{name} {st}".strip())
        else:
            sts = re.findall(STRENGTH, d, re.I)
            for i, (name, lab) in enumerate(mols):
                pieces.append(f"{name} {sts[i] if i < len(sts) else ''}".strip())
    # form text: dosage minus strengths
    form = d
    return ' + '.join(pieces), form

out = []
for r in rows:
    comp, form = build(r)
    r2 = dict(r); r2['comp'] = comp; r2['form'] = form
    out.append(r2)
json.dump(out, open('/workspace/medsaver-nppa/built.json','w'), indent=0, ensure_ascii=False)
for r in out:
    if '+' in r['medicine'] or r['sl'] in (1,4,11,12,23,59) or 'Paracetamol' in r['medicine']:
        print(r['source'], r['sl'], '|', r['medicine'], '|', r['dosage'], '/', r['unit'], '=>', r['comp'])
