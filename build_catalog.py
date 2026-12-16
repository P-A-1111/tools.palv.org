#!/usr/bin/env python3
"""Quality-curated catalog: kept tools + additions -> data/tools.json + redirects.

Curation source: ../curadoria-atual.json (keep/remove with reasons for the
original 646) plus a small extra cut list below. New tools come from
data/additions-<family>.json. Removed URLs redirect to the closest kept
tool or their category; AdSense-risk removals return 410.
"""
import json, os, collections, re
base = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(base, '..')
catalog = json.load(open(os.path.join(root, 'catalogo', 'catalogo.json')))
light = {t['slug']: t for t in catalog['tools']
         if t.get('classification') == 'cliente-leve' and t.get('kind') == 'base'}
cur = {x['slug']: x for x in json.load(open(os.path.join(root, 'curadoria-atual.json')))}
old = {slug: {'slug':slug,'category':light[slug]['category']} for slug in cur if slug in light}

# Extra cut on top of the audit: duplicates of stronger pages, fake/receipt
# generators and brand-meme pages that do not meet the quality bar.
EXTRA_CUT = {
 'left-pad-text','convert-text-to-uppercase','convert-text-to-lowercase',
 'convert-text-to-title-case','md5-encrypt-decrypt','sha1-encrypt-decrypt',
 'sha256-encrypt-decrypt','spotify-receipt-generator','wanted-poster-maker',
 'gta-wasted-generator','you-died-generator','undertale-text-box-generator',
 'vision-board-maker','polaroid-maker','photocard-maker','album-chart-maker',
 'thumb-impression-resize','bgmi-stylish-name','pubg-stylish-name',
 'valorant-name-generator','fortnite-name-generator','bible-trivia',
 'chinese-zodiac-calculator','falling-sand-simulator','mandelbrot-zoom',
 'solar-system-simulator','pendulum-simulator','projectile-motion-simulator',
 'game-of-life-simulator','add-curse-words-to-text','roblox-devex-calculator','robux-to-usd',
}
GONE_410 = {'add-curse-words-to-text','spotify-receipt-generator',
            'missing-poster-maker','generate-fake-text','hacker-typer'}
EQUIV = {
 'md5-encrypt-decrypt':'/hash-generator','sha1-encrypt-decrypt':'/hash-generator',
 'sha256-encrypt-decrypt':'/hash-generator',
 'convert-text-to-uppercase':'/case-converter','convert-text-to-lowercase':'/case-converter',
 'convert-text-to-title-case':'/case-converter',
 'bgmi-stylish-name':'/game-name-generator','pubg-stylish-name':'/game-name-generator',
 'valorant-name-generator':'/game-name-generator','fortnite-name-generator':'/game-name-generator',
}
CATMAP = {
 'Text Transform':'Text','Text Styles':'Text','Case':'Text','Text':'Text','Generate':'Text',
 'Clean & Convert':'Clean & Extract','Clean & Replace':'Clean & Extract',
 'Analyze & Extract':'Clean & Extract','Compare & Analyze':'Clean & Extract',
 'CSS':'Color & CSS','Color':'Color & CSS','Art & Craft':'Image',
 'Music & Audio':'Audio & Music','Social Media':'Social',
 'Games & Randomizers':'Games & Random','Editors':'Coding','QR & Barcode':'Coding',
 'Faith':'Miscellaneous','3D Printing':'Miscellaneous',
 'Science & Math Simulators':'Calculators','Military':'Calculators',
}
def cat(c): return CATMAP.get(c, c)
def slugify(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')

published, seen = [], {}
for group in ['text','dev','media','play']:
    mapping = json.load(open(os.path.join(base,'mappings',group+'.json')))
    for slug, m in mapping.items():
        if slug in EXTRA_CUT: continue
        if cur.get(slug,{}).get('decision') != 'keep': continue
        if slug not in light or slug in seen: continue
        seen[slug]=group; t=light[slug]
        published.append({'name':t['name'],'slug':slug,'category':cat(t['category']),
                          'family':group,'engine':m.get('engine',''),'config':m.get('config',{})})
added=[]
for group in ['text','dev','media','play','download']:
    path=os.path.join(base,'data',f'additions-{group}.json')
    if not os.path.exists(path): print('no additions',group); continue
    for t in json.load(open(path)):
        if t['slug'] in seen: print('WARN dup addition',t['slug']); continue
        seen[t['slug']]=group; t=dict(t); t['category']=cat(t['category'])
        published.append(t); added.append(t['slug'])
published.sort(key=lambda t:t['name'].lower())
json.dump(published, open(os.path.join(base,'data','tools.json'),'w'), ensure_ascii=False)

redirects={}
kept_cats={t['category'] for t in published}
for slug,t in old.items():
    if slug in seen: continue
    if slug in GONE_410: redirects[slug]='410'
    elif slug in EQUIV: redirects[slug]=EQUIV[slug]
    else:
        c=cat(t['category'])
        redirects[slug]=('/category/'+slugify(c)) if c in kept_cats else '/'
for s in GONE_410: redirects.setdefault(s,'410')
json.dump(redirects, open(os.path.join(base,'data','redirects.json'),'w'), ensure_ascii=False, indent=0)
removed=[s for s in old if s not in seen]
report={'kept_from_646':len([s for s in seen if s in old]),'removed':len(removed),
        'added':len(added),'published':len(published),
        'removed_slugs':sorted(removed),'added_slugs':sorted(added),
        'by_category':dict(collections.Counter(t['category'] for t in published).most_common())}
json.dump(report, open(os.path.join(root,'curadoria-final.json'),'w'), ensure_ascii=False, indent=1)
print(json.dumps({k:v for k,v in report.items() if not k.endswith('_slugs')}, indent=1))
