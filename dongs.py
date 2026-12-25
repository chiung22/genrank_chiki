# 행정동 중심 좌표를 만듭니다. 사용: python3 dongs.py <southkorea-maps의 kostat/2018 json 폴더> <wall 폴더>  자료: 통계청(KOSTAT) 센서스용 행정구역경계 2018
import json,re,sys,collections
G,W=sys.argv[1:3]; load=lambda n:json.load(open(f'{G}/{n}'))['features']
def rings(g): return [p[0] for p in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates'])]
def area_c(r):
    a=x=y=0
    for (x0,y0,*_),(x1,y1,*_) in zip(r,r[1:]+r[:1]): k=x0*y1-x1*y0; a+=k; x+=(x0+x1)*k; y+=(y0+y1)*k
    return (abs(a/2),x/(3*a),y/(3*a)) if a else (0,r[0][0],r[0][1])
def inside(p,r):
    x,y=p; c=False; j=len(r)-1
    for i in range(len(r)):
        xi,yi=r[i][:2]; xj,yj=r[j][:2]
        if (yi>y)!=(yj>y) and x<(xj-xi)*(y-yi)/(yj-yi)+xi: c=not c
        j=i
    return c
mun=load('skorea-municipalities-2018-geo.json'); sub=load('skorea-submunicipalities-2018-geo.json'); print(mun[0]['properties'],sub[0]['properties'],len(mun),len(sub))
sido={'11':'서울','21':'부산','22':'대구','23':'인천','24':'광주','25':'대전','26':'울산','29':'세종','31':'경기','32':'강원','33':'충북','34':'충남','35':'전북','36':'전남','37':'경북','38':'경남','39':'제주'}
name={m['properties']['code']:(sido[m['properties']['code'][:2]]+' '+re.sub(r'(시)(.+구)$',r'\1 \2',m['properties']['name'])).replace('세종 세종시','세종') for m in mun}
P=json.load(open(f'{W}/pins.json')); R={r['slug']:r for r in json.load(open(f'{W}/raw/regions.json'))}
for s,(la,lo) in P.items():
    hit=[name[m['properties']['code']] for m in mun if any(inside((lo,la),r) for r in rings(m['geometry']))]; d=[f['properties']['name'] for f in sub if any(inside((lo,la),r) for r in rings(f['geometry']))]
    want=R[s]['name_ko']; ok=hit and (R[s]['level']=='sido' or want.split()[-1] in hit[0]or want.replace('시','') in hit[0]); print('' if ok else '!!',s,want,hit,d,end=' ; ')
print()
B=collections.defaultdict(list)
for f in sub:
    p=f['properties']; n=p['name']; b=re.sub(r'(제?\d+([·.]\d+)*|본|\d*가\d*)동$','동',n); b=re.sub(r'\d+가동$','동',b); best=max((area_c(r) for r in rings(f['geometry'])),key=lambda t:t[0]); B[b if len(b)>1 else n,p['code'][:5]].append(best)
areas=sorted(set(name.values())); ix={n:i for i,n in enumerate(areas)}; miss=[k for k in B if k[1] not in name]; print('빠진 코드',len(miss))
D=[[n,ix[name[c]],round(sum(t[2] for t in v)/len(v),3),round(sum(t[1] for t in v)/len(v),3)] for (n,c),v in sorted(B.items()) if c in name]
C=[]
for m in mun:
    best=max((area_c(r) for r in rings(m['geometry'])),key=lambda t:t[0]); C.append([round(best[2],3),round(best[1],3)])
cent={name[m['properties']['code']]:c for m,c in zip(mun,C)}
json.dump({'areas':areas,'at':[cent[a] for a in areas],'dongs':D},open(f'{W}/dongs.json','w'),ensure_ascii=False,separators=(',',':')); print(len(areas),len(D),[d for d in D if d[0][:2] in('잠실','성수','판교','서현','홍제')])
