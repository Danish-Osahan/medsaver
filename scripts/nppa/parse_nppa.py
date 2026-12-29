import re, json, sys, html

def words_of(page):
    out=[]
    for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', page):
        out.append(dict(x0=float(m[1]), y0=float(m[2]), x1=float(m[3]), y1=float(m[4]), t=html.unescape(m[5])))
    return out

def parse(path, source):
    t=open(path, encoding='utf-8').read()
    pages=t.split('<page ')[1:]
    rows=[]
    bounds=None
    started=False
    for pi,p in enumerate(pages):
        ws=words_of(p)
        marks={w['t']:w for w in ws if w['t'] in ('(1)','(2)','(3)','(4)','(5)','(6a)','(6b)')}
        if not started:
            if len(marks)>=7 and any(w['t']=='Medicines' for w in ws):
                started=True
                # left edges of column content: use header labels
                def left(label, fallback):
                    c=[w['x0'] for w in ws if w['t']==label]
                    return min(c) if c else fallback
                med=left('Medicines', marks['(2)']['x0'])
                dose=left('Dosage', marks['(3)']['x0'])
                unit=left('Unit', marks['(4)']['x0'])
                so=left('Existing', marks['(6a)']['x0'])
                price_c=(marks['(5)']['x0']+marks['(5)']['x1'])/2
                bounds=dict(med=med, dose=dose, unit=unit, so=so, price_c=price_c,
                            hy=max(v['y1'] for v in marks.values()))
                print(source,'bounds',{k:round(v,1) for k,v in bounds.items()}, file=sys.stderr)
            else:
                continue
        hy = bounds['hy'] if len(marks)>=7 else 55
        endy=1e9
        for w in ws:
            if w['y0']>hy and (w['t'].startswith('Note') or w['t'].startswith('Notes')):
                endy=min(endy,w['y0'])
        body=[w for w in ws if w['y0']>hy+1 and w['y1']<endy and w['y0']<790]
        b=bounds
        anchors=[w for w in body if w['x1'] < b['med']-3 and re.fullmatch(r'\d+\.?', w['t'])]
        anchors.sort(key=lambda w:w['y0'])
        if not anchors: continue
        def yc(w): return (w['y0']+w['y1'])/2
        ac=[yc(a) for a in anchors]
        groups={i:[] for i in range(len(anchors))}
        ids=set(id(a) for a in anchors)
        for w in body:
            if id(w) in ids: continue
            y=yc(w)
            best=min(range(len(ac)), key=lambda i: abs(ac[i]-y))
            groups[best].append(w)
        for i,a in enumerate(anchors):
            cols={k:[] for k in ('med','dose','unit','price','so','date')}
            for w in groups[i]:
                x0=w['x0']; xc=(w['x0']+w['x1'])/2
                if x0 < b['dose']-4: c='med'
                elif x0 < b['unit']-6: c='dose'
                elif xc < b['price_c']-22: c='unit'
                elif x0 < b['so']-4: c='price'
                elif re.search(r'\d', w['t']) and re.search(r'\d{2}-\d{2}-\d{4}', w['t']): c='date'
                elif '(E)' in w['t'] or '(E' in w['t']: c='so'
                else:
                    c = 'so' if xc < (b['so'] + 40) else 'date'
                cols[c].append(w)
            def join(ws):
                ws=sorted(ws, key=lambda w:(round(w['y0']/4), w['x0']))
                return re.sub(r'\s+',' ',' '.join(w['t'] for w in ws)).strip()
            rows.append(dict(source=source, page=pi+1, sl=int(a['t'].rstrip('.')),
                medicine=join(cols['med']), dosage=join(cols['dose']), unit=join(cols['unit']),
                price=join(cols['price']), so=join(cols['so']), date=join(cols['date'])))
    return rows

if __name__=='__main__':
    allr=[]
    for path,src in [(sys.argv[i], sys.argv[i+1]) for i in range(1,len(sys.argv),2)]:
        r=parse(path,src)
        sls=[x['sl'] for x in r]
        dup=[s for s in set(sls) if sls.count(s)>1]
        print(src, len(r), 'max sl', max(sls) if sls else None, 'missing', sorted(set(range(1,max(sls)+1))-set(sls)) if sls else None, 'dups', dup, file=sys.stderr)
        allr+=r
    json.dump(allr, sys.stdout, indent=0, ensure_ascii=False)
