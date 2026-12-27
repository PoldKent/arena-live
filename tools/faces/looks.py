from paths import cast
COL=dict(black='black',char='dark charcoal',white='white',cream='cream',red='red',crim='crimson',teal='teal',navy='navy blue',blue='royal blue',sky='sky blue',violet='violet',dpurp='dark purple',cyan='bright cyan',orange='orange',gold='gold',steel='silver steel',steelD='dark steel',iron='dark iron',brown='brown',brownD='dark brown',tan='tan',fur='brown fur',stone='grey stone',stoneD='dark grey',moss='moss green',green='green',forest='dark forest green',jade='jade green',yel='yellow',ember='ember orange',ice='pale ice blue',pink='pink',magenta='magenta',night='dark indigo',wolf='grey fur',wolfL='white fur',crow='black',bark='bark brown',slate='slate grey',fox='fox orange',frost='frost white',earth='earth brown',wood='wooden',maroon='dark maroon',ash='ash grey',lime='lime green',olive='olive green',mint='mint green',rust='rust red',sand='sand beige',bronze='bronze',hWhite='white',lion='golden',birch='white birch',rockMoss='mossy green stone',basalt='black basalt',liz='bright sky blue',lizL='cream')
HC=dict(hBlack='black',hBrown='brown',hAub='auburn',hBlond='golden blonde',hWhite='silver white',hRed='flame red',hGray='grey',hSilver='silver',cyan='neon cyan',blue='electric blue')
HS=dict(spiky='tousled spiky {} hair',spikyS='short spiky {} hair',braid='{} hair with bangs and a long side braid',ponytail='{} hair in a high ponytail with loose bangs',long='long flowing {} hair',topknot='{} hair in a neat topknot bun',mohawk='{} mohawk hairstyle',short='short {} hair')
FACE={'kai':'handsome young adult man','mara':'beautiful adult woman','bruno':'handsome bald old man','rin':'handsome adult man ninja','kitsu':'gorgeous mature japanese woman','seki':'handsome japanese man','gorr':'handsome rugged viking man','petra':'beautiful strong adult brown skin woman','ulf':'handsome nordic man','volta':'beautiful adult woman','brasa':'handsome dark skin man','escarcha':'beautiful adult woman','silva':'handsome elf man, pointed ears','selene':'beautiful adult sorceress woman','ceniza':'beautiful adult brown skin woman, freckles','kenji':'handsome japanese samurai man','hana':'gorgeous mature japanese woman','daigo':'handsome fierce japanese samurai man','aurelio':'handsome noble knight man','elena':'beautiful adult woman knight','bastion':'handsome knight man, strong jaw'}
BEAST={'lobo':'noble anthropomorphic wolf warrior, wolf head, {skin} fur, {belly} muzzle, {eye} eyes','cuervo':'majestic {skin} raven bird warrior, {skin} raven head, {skin} feathers, golden beak, {eye} eyes','roca':'ancient golem carved humanoid stone face, {skin} rock, glowing {eye} eyes and glowing {eye} cracks','zumbo':'adorable {skin} baby storm dragon cub, vivid {skin} skin, big round head, huge shiny golden eyes, rosy cheeks, light muzzle, small ear fins with {crest} tips, two tiny golden horns, {cloud} fluffy hair tuft','raiz':'forest spirit with long animal deer skull head, long bone snout, large antlers, glowing {eye} eyes','oni':'handsome fierce muscular japanese warrior man, tanned skin, two ivory horns on forehead, {eye} eyes, small tusks, long wild white hair, bare shoulders','leo':'majestic anthropomorphic lion king warrior, lion head, {skin} fur, thick {mane} mane, {eye} eyes'}
def eye(c):
    r,g,b=c
    if min(c)>200:return 'white'
    if r>200 and g<120:return 'red'
    if r>200 and b>200:return 'violet'
    if r>190 and g>200:return 'golden yellow'
    if r>200:return 'amber orange' if b<120 else 'pink'
    if g>=180 and b<170:return 'emerald green'
    return 'icy blue' if b>200 else 'blue'
SKIN={('lobo',0):'silver grey',('lobo',4):'golden blonde',('lobo',2):'rust red',('oni',0):'red',('oni',1):'blue',('oni',4):'red',('roca',0):'grey',('roca',2):'black lava',('roca',3):'blue ice crystal',('roca',4):'sandstone',('leo',0):'golden',('leo',2):'golden',('leo',4):'golden',('cuervo',0):'glossy black',('cuervo',1):'albino snow white',('zumbo',4):'gold bronze',('zumbo',3):'dark indigo'}
def jobs():
    out=[];n={}
    for e in cast()['list']:
        k,c=e['id'],e['c'];i=n[k]=n.get(k,-1)+1;w=lambda f:COL.get(c.get(f),str(c.get(f)));a=[]
        if k in BEAST:
            who=BEAST[k].format(skin=SKIN.get((k,i),w('skin')),belly=w('belly'),crest=w('crest'),cloud=w('cloud'),eye=eye(c['eye']),mane=['reddish brown','white','dark brown','black','reddish brown'][i])
            if k=='roca':a.append(['green moss on top','thick moss and small ferns','molten lava','ice crystals','gold circlet'][i])
            if k=='raiz':a.append(['green moss mantle','birch branches, frost','autumn orange leaves','pink cherry blossoms','old mossy branches'][i])
        else:
            who=FACE[k];h=c.get('hair')
            if c.get('helm') and (c['helm']!='kabuto' or True) and not (k=='daigo' and i==3):
                a.append({'horned':'open face {} viking helmet with two curved horns','knight':'open face {} knight helmet with '+w('plume')+' plume' if c.get('plume') else 'open face {} gladiator helmet with crest','kabuto':'{} samurai kabuto helmet with golden crescent horns, open face'}[c['helm']].format(w('plate') if c.get('plate') else 'steel'))
            elif h:
                if h[0]=='hood':a.append(f'wearing {w("hair") if 0 else COL.get(h[1],h[1])} hood over head'+(' of chainmail' if h[1]=='steel' else ''))
                elif h[0]!='bald':a.append(HS[h[0]].format(HC.get(h[1],h[1])))
            if c.get('beard'):a.append(f'{HC[c["beard"]]} beard')
        if c.get('hat')=='straw':a.append('wide flat conical woven bamboo straw hat, light tan color')
        if c.get('hat')=='wizard':a.append(f'large pointed {COL[c["hatM"]]} wizard hat with gold band')
        if c.get('beanie'):a.append(f'{w("beanie")} knitted beanie')
        if c.get('band'):a.append(f'{w("band")} headband on forehead')
        if c.get('circlet'):a.append(f'{w("circlet")} crown circlet on forehead')
        if c.get('goggles'):a.append(f'{w("goggles")} aviator goggles on top of head')
        if c.get('shades'):a.append('dark sunglasses pushed up on the hair')
        if c.get('fox'):a.append('white fox mask with red markings worn on the side of her head')
        if c.get('mask'):a.append(f'{w("mask")} cloth ninja mask covering nose and mouth' if k!='kitsu' else 'red scarf under chin')
        if c.get('earring'):a.append(f'{w("earring")} earrings')
        cl={'kame':0};kind='kimono' if k in('kenji','hana','kitsu','seki','kai','mara','bruno') else 'robe' if c.get('robe') else 'tunic'
        if c.get('scarf'):a.append(f'{w("scarf")} scarf')
        if c.get('furC'):a.append(f'{w("furC")} on shoulders' if 'fur' in w('furC') else f'{w("furC")} fur on shoulders')
        if c.get('plate'):a.append(f'ornate {w("plate")} plate armor' if k!='daigo' else f'{w("plate")} lamellar samurai armor with gold trim')
        else:
            if c.get('coat'):a.append(f'{w("coat")} coat')
            elif c.get('jacket'):a.append(f'{w("jacket")} jacket')
            elif c.get('vest'):a.append(f'{w("vest")} vest')
            if c.get('top'):a.append(f'{w("top")} {kind}'+(f' with {w("trim")} trim' if c.get('trim') else ''))
            if c.get('pauld'):a.append(f'{w("pauld")} shoulder armor')
        if c.get('mantle'):a.append(f'{w("mantle")} mantle')
        elif c.get('cape'):a.append(f'{w("cape")} cape')
        elif c.get('tabard'):a.append(f'{w("tabard")} apron' if k in('petra','brasa') else f'{w("tabard")} tabard')
        if c.get('collar'):a.append(f'{w("collar")} collar')
        if c.get('pendant'):a.append(f'{w("pendant")} pendant')
        out.append(dict(k=k,i=i,who=who,wear=', '.join(a),beast=k in BEAST,masked=bool(c.get('mask')) and k!='kitsu',up=('rope' if c.get('hat')=='straw' else c.get('plate') if c.get('helm') else c.get('beanie') or c.get('hatM') and c.get('hat') and c['hatM'] or (c.get('hair') or ['','hGray'])[1]),down=c.get('plate') or c.get('coat') or c.get('jacket') or c.get('vest') or c.get('mantle') or c.get('top') or c.get('furC') or 'brown'))
    return out
if __name__=='__main__':
    for j in jobs():print(j['k'],j['i'],'|',j['who'],'|',j['wear'])
