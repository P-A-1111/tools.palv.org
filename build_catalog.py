#!/usr/bin/env python3
"""Merge catalog + family mappings -> data/tools.json (published) + pending list."""
import json, os, collections
base = os.path.dirname(os.path.abspath(__file__))
catalog = json.load(open(os.path.join(base, '..', 'catalogo', 'catalogo.json')))
light = {t['slug']: t for t in catalog['tools']
         if t.get('classification') == 'cliente-leve' and t.get('kind') == 'base'}
# Removed at the owner's request: profanity/insult generators.
EXCLUDED = {'add-curse-words-to-text'}
published, seen = [], {}
for group in ['text', 'dev', 'media', 'play']:
    path = os.path.join(base, 'mappings', group + '.json')
    if not os.path.exists(path):
        print(group, 'MISSING mapping'); continue
    mapping = json.load(open(path))
    n = 0
    for slug, m in mapping.items():
        if slug in EXCLUDED:
            continue
        if slug not in light:
            print('WARN not in light catalog:', slug); continue
        if slug in seen:
            print('WARN duplicate slug:', slug, seen[slug], group); continue
        seen[slug] = group
        t = light[slug]
        published.append({'name': t['name'], 'slug': slug, 'category': t['category'],
                          'family': group, 'engine': m.get('engine', ''),
                          'config': m.get('config', {})})
        n += 1
    print(group, n)
published.sort(key=lambda t: t['name'].lower())
os.makedirs(os.path.join(base, 'data'), exist_ok=True)
json.dump(published, open(os.path.join(base, 'data', 'tools.json'), 'w'), ensure_ascii=False)
pending = [t for s, t in sorted(light.items()) if s not in seen and s not in EXCLUDED]
json.dump(pending, open(os.path.join(base, 'data', 'pending.json'), 'w'), ensure_ascii=False, indent=1)
print('published', len(published), 'pending', len(pending), 'of', len(light))
print('by category published:', dict(collections.Counter(t['category'] for t in published).most_common()))
print('by category pending:', dict(collections.Counter(t['category'] for t in pending).most_common()))
