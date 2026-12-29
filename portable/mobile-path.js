// v1.92 · Camino del campeón: thirty fights that follow the hero's journey and end where they began. PolKent: the story is never
// written or explained; it is only in who fights, who arrives, who changes side and in what outfit. This file holds the cast, the
// fights and what happens in the middle of them; portable/mobile-play.js keeps the menus, the stars and the borrowed rules.
// Every outfit used here belongs to one bot: [class, character, outfit].
const ARENA_PATH_CAST=Object.freeze({
    kai:['kame',0,0],kaiCampeon:['kame',0,4],lobo:['kame',3,0],loboNegro:['kame',3,3],bruno:['kame',2,4],mara:['kame',1,0],
    rin:['ninja',0,0],rinRojo:['ninja',0,1],kitsu:['ninja',1,0],kitsuNoche:['ninja',1,3],seki:['ninja',2,0],cuervo:['ninja',3,0],cuervoNegro:['ninja',3,3],
    gorr:['titan',0,3],petra:['titan',1,0],roca:['titan',3,2],ulf:['titan',2,0],
    volta:['trueno',0,0],brasa:['trueno',1,0],escarcha:['trueno',2,0],zumbo:['trueno',3,0],zumboNoche:['trueno',3,3],
    silva:['esmeralda',0,0],selene:['esmeralda',1,0],seleneEclipse:['esmeralda',1,1],seleneReina:['esmeralda',1,4],ceniza:['esmeralda',2,0],
    raiz:['esmeralda',3,0],raizAnciano:['esmeralda',3,4],raizAbedul:['esmeralda',3,1],raizOtono:['esmeralda',3,2],
    kenji:['bushido',0,0],hana:['bushido',1,0],daigo:['bushido',2,0],oni:['bushido',3,0],oniRey:['bushido',3,4],kenjiMaestro:['bushido',0,2],hanaGrulla:['bushido',1,3],
    aurelio:['guardian',0,0],aurelioNegro:['guardian',0,3],elena:['guardian',1,0],bastion:['guardian',2,0],leo:['guardian',3,0],leoNegro:['guardian',3,3],aurelioCruzado:['guardian',0,1],elenaRosa:['guardian',1,2]
});
// host: a tournament fight, the only ones Don Ulo narrates in the story.
// foes and with: who is against you and at your side; name*2 is a giant twice as big. step: where a part of the journey begins.
// on: the stage. 'rotate' is Original (Arena, then Smash, then 1 vs 1 as they fall, and back if somebody arrives); 'iso', 'smash' and
// '1v1' stay there. By lives unless it says otherwise: lives are the ones of your side and theirs of the others, 1 by default; a giant has
// one long life. time: by time, everybody comes back and the side with more knockouts wins. last: hold out that many seconds; wave: who
// keeps coming.
// damage: what the rivals' hits do to you; hp: their life; boss: the life of a giant; force: how hard a giant hits; push: how far you fly;
// skill: 0 to 1, how fast and careful they are; grace: protected seconds at the start.
// mod: the kind of round (powers, push, damage, speed); event: what the arena does every few seconds (wind, holes); shrink: it closes in.
// events: [when, what, what…]. When: «life who %», «ko who» (for good), «ko any», «left n», «sec n».
// What: «arrive who side», «rage who», «betray who who…» (one or two of them, never the same), «look who n», «leave who».
const ARENA_PLAY_PATH=Object.freeze([
    {step:1,on:'1v1',host:1,foes:'kai',damage:.33,hp:.7,bonus:[['hp',60],['fast',40]]},
    {on:'rotate',foes:'rin kitsu',damage:.3,hp:.6,bonus:[['hp',70],['fast',65]]},
    {step:1,on:'smash',with:'kai',foes:'rin kitsu cuervo',damage:.24,hp:.7,bonus:[['ally','kai'],['ko',2]]},
    {on:'smash',with:'kai',foes:'gorr*2',allyHp:.35,damage:.33,push:.7,boss:7,force:1.3,last:40,bonus:[['hp',15],['hp',35]]},
    {on:'1v1',foes:'bruno',lives:2,damage:.75,hp:1.1,skill:.2,powers:'melee',bonus:[['hp',40],['fast',50]]},
    {step:1,on:'rotate',foes:'seki',damage:.35,hp:.75,events:[['life seki 50','arrive rin x']],bonus:[['hp',60],['fast',95]]},
    {on:'smash',lives:2,with:'kai',foes:'gorr*2',damage:.35,push:.7,boss:2.4,force:1.3,bonus:[['ally','kai'],['hp',45]]},
    {step:1,on:'iso',mod:'push',time:75,with:'aurelio elena bastion leo aurelioCruzado',foes:'kenji hana daigo oni kenjiMaestro hanaGrulla',damage:.6,hp:.9,bonus:[['ko',2],['ko',4]]},
    {on:'iso',lives:2,theirs:2,with:'kenji hana daigo oni kenjiMaestro',foes:'aurelio elena bastion leo aurelioCruzado elenaRosa',damage:.32,hp:.7,mod:'powers',bonus:[['ko',3],['ko',5]]},
    {on:'rotate',foes:'kenji hana',damage:.26,hp:.8,events:[['ko kenji','rage hana'],['ko hana','rage kenji']],bonus:[['hp',60],['fast',70]]},
    {on:'smash',lives:2,foes:'oniRey*2.1 daigo',damage:.15,hp:.55,push:.7,boss:1.5,force:1.2,events:[['ko daigo','rage oniRey']],bonus:[['hp',40],['fast',100]]},
    {on:'smash',lives:2,foes:'silva raiz ceniza',damage:.4,hp:.9,powers:'melee',bonus:[['hp',40],['fast',85]]},
    {on:'smash',time:75,with:'zumbo',foes:'volta brasa escarcha',damage:.35,hp:.65,mod:'speed',bonus:[['ko',2],['ko',4]]},
    {on:'rotate',foes:'silva ceniza',idle:'selene',damage:.25,hp:.8,events:[['ko any','leave selene']],bonus:[['hp',60],['fast',75]]},
    {step:1,on:'smash',with:'zumbo',foes:'raiz silva',wave:'ceniza raizAbedul raizOtono silva raiz ceniza',last:90,damage:.2,hp:.6,bonus:[['ko',3],['hp',45]]},
    {on:'smash',lives:2,with:'zumbo',foes:'raizAnciano*2.2',damage:.22,hp:.5,push:.7,boss:2.2,force:1.3,events:[['life raizAnciano 50','look raizAnciano 3','arrive raizAbedul x','arrive raizOtono x']],bonus:[['ally','zumbo'],['hp',35]]},
    {on:'iso',foes:'loboNegro cuervoNegro leoNegro',damage:.16,hp:.5,shrink:1,bonus:[['hp',40],['ko',3]]},
    {step:1,on:'rotate',with:'aurelio zumbo rin',foes:'daigo kenji oni hana brasa escarcha',allyHp:2.6,damage:.24,hp:.44,events:[['left 2/mates 1','betray aurelio zumbo rin']],bonus:[['ko',3],['hp',60]]},
    {on:'iso',event:'wind',lives:2,theirs:2,foes:'zumboNoche',damage:1.05,hp:.9,skill:.3,mod:'speed',events:[['ko zumboNoche','look zumboNoche 0']],bonus:[['hp',40],['fast',60]]},
    {on:'rotate',with:'bruno',foes:'loboNegro kitsuNoche cuervoNegro leoNegro',allyHp:.75,damage:.3,hp:.65,bonus:[['ko',4],['hp',70]]},
    {on:'iso',event:'holes',foes:'seleneEclipse*2.2',damage:.17,push:.5,boss:1.45,force:1.2,rise:1,bonus:[['hp',30],['fast',75]]},
    {step:1,on:'rotate',with:'rin',foes:'kitsuNoche cuervoNegro loboNegro',damage:.45,hp:.85,bonus:[['ally','rin'],['ko',3]]},
    {on:'rotate',lives:2,foes:'aurelioNegro*1.8',damage:.38,push:.7,boss:2.6,force:1.3,skill:.3,events:[['life aurelioNegro 50','arrive elena me'],['ko aurelioNegro','look aurelioNegro 0']],bonus:[['hp',60],['fast',140]]},
    {on:'rotate',with:'aurelio kenji elena hana',foes:'leoNegro loboNegro cuervoNegro kitsuNoche rinRojo roca zumboNoche',damage:.3,hp:.65,mod:'powers',bonus:[['ko',3],['ko',5]]},
    {on:'iso',time:75,with:'gorr*2',foes:'leoNegro kitsuNoche loboNegro rinRojo roca cuervoNegro',damage:1.1,hp:1.4,boss:.8,force:1,bonus:[['ko',3],['ko',5]]},
    {on:'rotate',lives:3,foes:'loboNegro rinRojo roca escarcha ceniza oni leoNegro',damage:.36,hp:.63,mod:'powers',bonus:[['hp',60],['fast',115]]},
    {on:'smash',lives:2,foes:'raizAnciano*2',damage:.2,push:.7,boss:.75,force:1.25,events:[['ko raizAnciano','arrive oniRey*2 x'],['ko oniRey','arrive aurelioNegro*1.8 x']],bonus:[['hp',40],['fast',160]]},
    {on:'smash',lives:2,foes:'seleneReina*2.4',damage:.5,push:.7,boss:5,force:1.5,skill:.3,events:[['sec 8','arrive kai me'],['life seleneReina 80','arrive gorr me'],['life seleneReina 65','arrive hana me'],['life seleneReina 50','arrive zumbo me','rage seleneReina'],['life seleneReina 35','arrive aurelio me']],bonus:[['hp',35],['fast',75]]},
    {step:1,on:'iso',host:1,time:90,free:1,foes:'kai rin kenji elena zumbo raiz gorr bastion hana petra volta',damage:.4,hp:.7,top:3,mod:'damage',bonus:[['ko',5],['win',1]]},
    {on:'1v1',host:1,lives:2,theirs:2,foes:'kaiCampeon',final:1,damage:1.2,hp:1.15,skill:1,bonus:[['hp',35],['fast',80]]}
].map(stage=>Object.freeze({top:1,...stage})));
// PolKent: chapters and fights have a title and a line that makes you curious and never says how it ends. One row per text, in the
// order of the languages of the game: es, en, fr, de, zh, ja, pt, it.
const ARENA_PATH_CHAPTERS=Object.freeze([
    ['Un día cualquiera','A day like any other','Un jour comme les autres','Ein Tag wie jeder andere','平常的一天','いつもの一日','Um dia qualquer','Un giorno qualunque'],
    ['La llamada','The call','L’appel','Der Ruf','召唤','呼び声','O chamado','La chiamata'],
    ['Sin vuelta atrás','No way back','Sans retour','Kein Zurück','没有退路','もう戻れない','Sem volta','Senza ritorno'],
    ['Amigos y enemigos','Friends and enemies','Amis et ennemis','Freunde und Feinde','朋友与敌人','友と敵','Amigos e inimigos','Amici e nemici'],
    ['Lo profundo','The depths','Les profondeurs','Die Tiefe','深处','奥深く','As profundezas','Il profondo'],
    ['El precio','The price','Le prix','Der Preis','代价','代償','O preço','Il prezzo'],
    ['El regreso','The return','Le retour','Die Rückkehr','归来','帰還','O retorno','Il ritorno'],
    ['A casa','Home','Vers la maison','Nach Hause','回家','家へ','Para casa','A casa']
]);
const ARENA_PATH_TITLES=Object.freeze([
    [['El rival de siempre','The usual rival','Le rival de toujours','Der ewige Rivale','老对手','いつものライバル','O rival de sempre','Il rivale di sempre'],['Hoy tampoco te lo pondrá fácil.','He won’t make it easy today either.','Aujourd’hui non plus, rien ne sera facile.','Auch heute macht er es dir nicht leicht.','今天他也不会手软。','今日も手加減はない。','Hoje também não vai facilitar.','Neanche oggi ti renderà la vita facile.']],
    [['Inseparables','Inseparable','Inséparables','Unzertrennlich','形影不离','離れない二人','Inseparáveis','Inseparabili'],['Si molestas a uno, vienen los dos.','Bother one and both will come.','Si tu en déranges un, les deux arrivent.','Störst du einen, kommen beide.','惹了一个，两个都会来。','一人を怒らせると、二人で来る。','Mexa com um e vêm os dois.','Se ne disturbi uno, arrivano in due.']],
    [['Del mismo lado','On the same side','Du même côté','Auf derselben Seite','同一阵线','同じ側','Do mesmo lado','Dalla stessa parte'],['Ayer era tu rival.','Yesterday he was your rival.','Hier, c’était ton rival.','Gestern war er dein Rivale.','昨天他还是你的对手。','昨日まではライバルだった。','Ontem era seu rival.','Ieri era il tuo rivale.']],
    [['Tiembla el suelo','The ground shakes','Le sol tremble','Die Erde bebt','大地震颤','大地が揺れる','O chão treme','La terra trema'],['Aguanta todo lo que puedas.','Hold on as long as you can.','Tiens aussi longtemps que tu peux.','Halte durch, so lange du kannst.','尽力撑下去。','できるだけ耐えろ。','Aguente o quanto puder.','Resisti più che puoi.']],
    [['El viejo maestro','The old master','Le vieux maître','Der alte Meister','老师父','老師','O velho mestre','Il vecchio maestro'],['Guarda tus trucos. Aquí se aprende a golpes.','Save your tricks. Here you learn by blows.','Range tes astuces. Ici, on apprend par les coups.','Lass deine Tricks. Hier lernt man durch Schläge.','收起你的花招，这里靠拳头学习。','小細工は無用。ここでは拳で学ぶ。','Guarde seus truques. Aqui se aprende na pancada.','Niente trucchi. Qui si impara a suon di colpi.']],
    [['El guardián del paso','The keeper of the pass','Le gardien du passage','Der Wächter des Passes','关口守卫','峠の番人','O guardião da passagem','Il guardiano del passo'],['Parece estar solo.','He seems to be alone.','Il a l’air d’être seul.','Er scheint allein zu sein.','他看起来是一个人。','一人のようだ。','Parece estar sozinho.','Sembra essere solo.']],
    [['La revancha','The rematch','La revanche','Die Revanche','再战','再戦','A revanche','La rivincita'],['Esta vez no vas a correr.','This time you won’t run.','Cette fois, tu ne fuiras pas.','Diesmal läufst du nicht weg.','这次你不会逃。','今度は逃げない。','Desta vez você não vai correr.','Stavolta non scapperai.']],
    [['La guerra','The war','La guerre','Der Krieg','战争','戦争','A guerra','La guerra'],['Dos ejércitos, una sola arena.','Two armies, one arena.','Deux armées, une seule arène.','Zwei Heere, eine Arena.','两支军队，一座竞技场。','二つの軍、一つのアリーナ。','Dois exércitos, uma só arena.','Due eserciti, una sola arena.']],
    [['La otra bandera','The other flag','L’autre drapeau','Die andere Fahne','另一面旗','もう一つの旗','A outra bandeira','L’altra bandiera'],['Toda guerra tiene dos lados.','Every war has two sides.','Toute guerre a deux camps.','Jeder Krieg hat zwei Seiten.','每场战争都有两面。','どんな戦争にも二つの側がある。','Toda guerra tem dois lados.','Ogni guerra ha due lati.']],
    [['La pareja','The couple','Le couple','Das Paar','伴侣','二人','O casal','La coppia'],['Nunca los verás separados.','You will never see them apart.','Tu ne les verras jamais séparés.','Man sieht sie nie getrennt.','他们从不分开。','離れている姿は見られない。','Você nunca os verá separados.','Non li vedrai mai separati.']],
    [['El Rey Oni','The Oni King','Le Roi Oni','Der Oni-König','鬼王','鬼の王','O Rei Oni','Il Re Oni'],['Su guardia no se aparta de él.','His guard never leaves his side.','Son garde ne le quitte jamais.','Seine Wache weicht nicht von ihm.','护卫寸步不离。','護衛は決して離れない。','Seu guarda não sai do lado dele.','La sua guardia non lo lascia mai.']],
    [['El bosque','The forest','La forêt','Der Wald','森林','森','A floresta','Il bosco'],['Algo inusual sucede entre los árboles.','Something unusual is happening among the trees.','Il se passe quelque chose d’étrange entre les arbres.','Zwischen den Bäumen geht etwas Seltsames vor.','林间有些不寻常。','木々の間で何かがおかしい。','Algo incomum acontece entre as árvores.','Qualcosa di insolito accade tra gli alberi.']],
    [['Un amigo inesperado','An unexpected friend','Un ami inattendu','Ein unerwarteter Freund','意外的朋友','思わぬ友','Um amigo inesperado','Un amico inaspettato'],['Pequeño, pero no lo subestimes.','Small, but don’t underestimate him.','Petit, mais ne le sous-estime pas.','Klein, aber unterschätze ihn nicht.','个子小，但别小看他。','小さいが、あなどるな。','Pequeno, mas não o subestime.','Piccolo, ma non sottovalutarlo.']],
    [['Alguien observa','Someone is watching','Quelqu’un observe','Jemand sieht zu','有人在看','誰かが見ている','Alguém observa','Qualcuno osserva'],['No estás solo.','You are not alone.','Tu n’es pas seul.','Du bist nicht allein.','你并不孤单。','ひとりではない。','Você não está sozinho.','Non sei solo.']],
    [['Resiste con Zumbo','Hold out with Zumbo','Résiste avec Zumbo','Halte durch mit Zumbo','与 Zumbo 一起坚守','Zumboと耐えろ','Resista com Zumbo','Resisti con Zumbo'],['No dejarán de venir.','They won’t stop coming.','Ils ne cesseront pas de venir.','Sie hören nicht auf zu kommen.','他们会不断涌来。','敵は止まらない。','Eles não vão parar de vir.','Non smetteranno di arrivare.']],
    [['El Anciano','The Elder','L’Ancien','Der Alte','长者','長老','O Ancião','L’Anziano'],['Lleva siglos dormido.','Asleep for centuries.','Il dort depuis des siècles.','Er schläft seit Jahrhunderten.','他已沉睡数百年。','何百年も眠っている。','Dorme há séculos.','Dorme da secoli.']],
    [['Sin suelo','No ground','Sans sol','Ohne Boden','无立足之地','足場なし','Sem chão','Senza terreno'],['Cada vez queda menos lugar.','There is less and less room.','Il reste de moins en moins de place.','Es bleibt immer weniger Platz.','地方越来越小。','居場所が減っていく。','Sobra cada vez menos lugar.','Resta sempre meno spazio.']],
    [['La traición','The betrayal','La trahison','Der Verrat','背叛','裏切り','A traição','Il tradimento'],['Mira bien quién está a tu lado.','Look closely at who stands beside you.','Regarde bien qui est à tes côtés.','Sieh genau hin, wer neben dir steht.','看清你身边的人。','隣にいるのが誰か、よく見ろ。','Olhe bem quem está ao seu lado.','Guarda bene chi hai accanto.']],
    [['Esos ojos','Those eyes','Ces yeux','Diese Augen','那双眼睛','あの目','Aqueles olhos','Quegli occhi'],['Los has visto antes.','You have seen them before.','Tu les as déjà vus.','Du hast sie schon gesehen.','你曾经见过。','見覚えがある。','Você já os viu antes.','Li hai già visti.']],
    [['La lección','The lesson','La leçon','Die Lektion','一课','教え','A lição','La lezione'],['El maestro sabe algo que tú no.','The master knows something you don’t.','Le maître sait quelque chose que tu ignores.','Der Meister weiß etwas, das du nicht weißt.','师父知道你不知道的事。','師は、おまえの知らないことを知っている。','O mestre sabe algo que você não sabe.','Il maestro sa qualcosa che tu non sai.']],
    [['El eclipse','The eclipse','L’éclipse','Die Finsternis','日食','蝕','O eclipse','L’eclissi'],['Cuando se apague la luz, no te rindas.','When the light goes out, don’t give up.','Quand la lumière s’éteindra, n’abandonne pas.','Wenn das Licht erlischt, gib nicht auf.','当光熄灭时，不要放弃。','光が消えても、あきらめるな。','Quando a luz se apagar, não desista.','Quando la luce si spegnerà, non arrenderti.']],
    [['Cuentas pendientes','Unfinished business','Comptes à régler','Offene Rechnungen','未了之事','残された因縁','Contas pendentes','Conti in sospeso'],['Rin tiene algo que resolver.','Rin has something to settle.','Rin a quelque chose à régler.','Rin muss etwas klären.','Rin 有事要了结。','Rinには決着をつけることがある。','Rin tem algo a resolver.','Rin ha qualcosa da risolvere.']],
    [['El Caballero Negro','The Black Knight','Le Chevalier Noir','Der Schwarze Ritter','黑骑士','黒騎士','O Cavaleiro Negro','Il Cavaliere Nero'],['Nadie ha visto su rostro.','No one has seen his face.','Personne n’a vu son visage.','Niemand hat sein Gesicht gesehen.','没人见过他的脸。','素顔を見た者はいない。','Ninguém viu seu rosto.','Nessuno ha visto il suo volto.']],
    [['Una sola bandera','One single flag','Un seul drapeau','Eine einzige Fahne','同一面旗','一つの旗','Uma só bandeira','Una sola bandiera'],['Ayer se odiaban.','Yesterday they hated each other.','Hier, ils se haïssaient.','Gestern hassten sie sich.','昨天他们还彼此憎恨。','昨日まで憎み合っていた。','Ontem eles se odiavam.','Ieri si odiavano.']],
    [['El gigante','The giant','Le géant','Der Riese','巨人','巨人','O gigante','Il gigante'],['Qué bueno tenerlo cerca.','Good to have him near.','Content de l’avoir tout près.','Gut, dass er in der Nähe ist.','有他在身边真好。','そばにいると心強い。','Que bom tê-lo por perto.','Che bello averlo vicino.']],
    [['Solo contra todos','Alone against all','Seul contre tous','Allein gegen alle','孤身对众','一人で全員と','Sozinho contra todos','Solo contro tutti'],['Que vengan.','Let them come.','Qu’ils viennent.','Sollen sie kommen.','让他们来吧。','かかってこい。','Que venham.','Che vengano.']],
    [['Sin descanso','No rest','Sans repos','Ohne Pause','没有喘息','休みなし','Sem descanso','Senza riposo'],['Guarda fuerzas.','Save your strength.','Garde des forces.','Spar dir Kraft auf.','保留体力。','力を残しておけ。','Guarde forças.','Conserva le forze.']],
    [['La Reina Lunar','The Moon Queen','La Reine Lunaire','Die Mondkönigin','月之女王','月の女王','A Rainha Lunar','La Regina Lunare'],['Todo lleva hasta aquí.','Everything leads here.','Tout mène ici.','Alles führt hierher.','一切都通向这里。','すべてはここに至る。','Tudo leva até aqui.','Tutto porta qui.']],
    [['La fiesta','The party','La fête','Das Fest','庆典','祭り','A festa','La festa'],['Hoy nadie es enemigo.','Today no one is an enemy.','Aujourd’hui, personne n’est un ennemi.','Heute ist niemand ein Feind.','今天没有敌人。','今日は誰も敵ではない。','Hoje ninguém é inimigo.','Oggi nessuno è un nemico.']],
    [['Donde todo empezó','Where it all began','Là où tout a commencé','Wo alles begann','一切开始的地方','すべての始まりの場所','Onde tudo começou','Dove tutto è iniziato'],['Alguien te espera.','Someone is waiting for you.','Quelqu’un t’attend.','Jemand wartet auf dich.','有人在等你。','誰かが待っている。','Alguém espera por você.','Qualcuno ti aspetta.']]
]);
// PolKent: few lines of text, at the start, halfway (depending on how the fight goes) and on winning. Your fighter never speaks.
// [who, when, what]: whoever of the list still stands says it; * is the rival who is left, or the one who turned on you.
const ARENA_PATH_TALK=Object.freeze([
    [['kai','',['¿Otra vez tú? Perfecto.','You again? Perfect.','Encore toi ? Parfait.','Du schon wieder? Perfekt.','又是你？正好。','またお前か？ちょうどいい。','Você de novo? Perfeito.','Ancora tu? Perfetto.']],
     ['kai','life kai 55',['Hoy pegas más fuerte.','You hit harder today.','Tu frappes plus fort aujourd’hui.','Heute schlägst du härter zu.','你今天出拳更重了。','今日は一段と重いな。','Hoje você bate mais forte.','Oggi colpisci più forte.']],
     ['kai','',['Mañana, la revancha.','Tomorrow, the rematch.','Demain, la revanche.','Morgen gibt’s die Revanche.','明天再战。','明日、再戦だ。','Amanhã, a revanche.','Domani, la rivincita.']]],
    [['rin kitsu','',['Somos dos. Siempre dos.','There are two of us. Always two.','On est deux. Toujours deux.','Wir sind zu zweit. Immer zu zweit.','我们是两个人。永远都是。','私たちは二人。いつだって二人。','Somos dois. Sempre dois.','Siamo in due. Sempre in due.']],
     ['*','ko any',['¡Levántate!','Get up!','Relève-toi !','Steh auf!','快起来！','立って！','Levanta!','Alzati!']],
     ['kitsu','',['Nadie nos había separado.','No one had ever split us up.','Personne ne nous avait séparés.','Niemand hatte uns je getrennt.','从没有人能把我们分开。','引き離されたのは初めてだ。','Ninguém nunca nos separou.','Nessuno ci aveva mai divisi.']]],
    [['kai','',['Hoy peleo contigo.','Today I fight beside you.','Aujourd’hui, je me bats avec toi.','Heute kämpfe ich an deiner Seite.','今天我和你并肩作战。','今日はお前と一緒に戦う。','Hoje eu luto ao seu lado.','Oggi combatto con te.']],
     ['cuervo kitsu rin','left 2/sec 16',['Algo viene. ¿No lo oyen?','Something’s coming. Can’t you hear it?','Quelque chose arrive. Vous n’entendez pas ?','Da kommt etwas. Hört ihr es nicht?','有东西来了。你们没听见吗？','何か来る。聞こえないか？','Algo está vindo. Não ouvem?','Arriva qualcosa. Non lo sentite?']],
     ['kai','',['¿Sentiste eso? El suelo…','Did you feel that? The ground…','Tu as senti ça ? Le sol…','Hast du das gespürt? Der Boden…','你感觉到了吗？地面……','今の、感じたか？地面が…','Sentiu isso? O chão…','L’hai sentito? Il terreno…']]],
    [['kai','',['Ese no es de aquí.','That one’s not from around here.','Celui-là n’est pas d’ici.','Der ist nicht von hier.','那家伙不是这里的人。','あいつ、ここの者じゃない。','Esse não é daqui.','Quello non è di qui.']],
     ['gorr','life gorr 70/sec 16',['¿Eso es todo?','Is that all?','C’est tout ?','Ist das alles?','就这点本事？','それだけか？','Isso é tudo?','Tutto qui?']],
     ['gorr','',['Sigues de pie. Interesante.','Still standing. Interesting.','Toujours debout. Intéressant.','Du stehst noch. Interessant.','你还站着。有意思。','まだ立っているのか。面白い。','Ainda de pé. Interessante.','Sei ancora in piedi. Interessante.']]],
    [['bruno','',['Sin trucos. Enséñame tus manos.','No tricks. Show me your hands.','Pas de ruses. Montre-moi tes poings.','Keine Tricks. Zeig mir deine Fäuste.','别耍花招。让我看看你的拳头。','小細工はなしだ。拳を見せてみろ。','Sem truques. Mostre suas mãos.','Niente trucchi. Mostrami le tue mani.']],
     ['bruno','up',['Te levantas. Bien.','You get back up. Good.','Tu te relèves. Bien.','Du stehst wieder auf. Gut.','你站起来了。很好。','立ち上がったな。よし。','Você se levanta. Bom.','Ti rialzi. Bene.']],
     ['bruno','',['Ya puedes ir. Yo iré detrás.','You can go now. I’ll be right behind.','Tu peux y aller. Je te suivrai.','Du kannst jetzt gehen. Ich komme nach.','你可以出发了。我会跟在后面。','もう行っていい。私も後から行く。','Já pode ir. Eu vou logo atrás.','Ora puoi andare. Io ti seguirò.']]],
    [['seki','',['Nadie cruza este paso.','No one crosses this pass.','Personne ne franchit ce col.','Niemand überquert diesen Pass.','谁也别想过这道关。','この峠は誰も通さん。','Ninguém cruza esta passagem.','Nessuno attraversa questo passo.']],
     ['rin','here rin',['¡Seki, aguanta!','Seki, hold on!','Seki, tiens bon !','Seki, halte durch!','Seki，撑住！','Seki、耐えて！','Seki, aguenta!','Seki, resisti!']],
     ['seki','',['Pasa. Pero no volverás igual.','Go on. But you won’t come back the same.','Passe. Mais tu ne reviendras pas pareil.','Geh. Aber du kehrst verändert zurück.','过去吧。但你回来时会变成另一个人。','通れ。だが、同じままでは戻れんぞ。','Passe. Mas você não voltará igual.','Passa. Ma non tornerai come prima.']]],
    [['gorr','',['Tú otra vez.','You again.','Encore toi.','Du schon wieder.','又是你。','またお前か。','Você de novo.','Ancora tu.']],
     ['kai','life gorr 55',['¡Ahora, juntos!','Now, together!','Maintenant, ensemble !','Jetzt, zusammen!','就是现在，一起上！','今だ、一緒に！','Agora, juntos!','Adesso, insieme!']],
     ['gorr','',['Nadie me había derribado.','No one had ever knocked me down.','Personne ne m’avait jamais mis à terre.','Mich hat noch nie jemand umgehauen.','从没有人把我打倒过。','倒されたのは初めてだ。','Ninguém nunca tinha me derrubado.','Nessuno mi aveva mai buttato giù.']]],
    [['aurelio elena','',['Por los Guardianes.','For the Guardians.','Pour les Gardiens.','Für die Wächter.','为了守护者。','ガーディアンのために。','Pelos Guardiões.','Per i Guardiani.']],
     ['kenji hana','sec 32',['¿Sabes por qué peleas?','Do you know why you fight?','Sais-tu pourquoi tu te bats ?','Weißt du, wofür du kämpfst?','你知道自己为何而战吗？','なぜ戦うのか、わかっているか？','Você sabe por que luta?','Sai perché combatti?']],
     ['aurelio','',['Confío en ti.','I trust you.','J’ai confiance en toi.','Ich vertraue dir.','我相信你。','君を信じている。','Confio em você.','Mi fido di te.']]],
    [['kenji','',['Ahora mira desde aquí.','Now look from this side.','Maintenant, regarde d’ici.','Jetzt sieh es von hier aus.','现在，从这边看看。','今度はこちら側から見てみろ。','Agora olhe daqui.','Ora guarda da qui.']],
     ['elena aurelio bastion','sec 13',['¿Tú, con ellos?','You, with them?','Toi, avec eux ?','Du, bei denen?','你，和他们一起？','あなたが、あちら側に？','Você, com eles?','Tu, con loro?']],
     ['kenji','',['Los dos lados lloran igual.','Both sides weep the same.','Les deux camps pleurent pareil.','Beide Seiten weinen gleich.','两边流的泪都一样。','涙はどちらの側も同じだ。','Os dois lados choram igual.','Le due parti piangono allo stesso modo.']]],
    [['hana','',['No nos separarán.','You won’t tear us apart.','Personne ne nous séparera.','Uns trennt niemand.','没人能拆散我们。','誰にも引き離させない。','Não vão nos separar.','Non ci separeranno.']],
     ['*','ko any',['¡Eso no te lo perdono!','I’ll never forgive you for that!','Ça, je ne te le pardonne pas !','Das verzeihe ich dir nie!','我绝不原谅你！','絶対に許さない！','Isso eu não perdoo!','Questo non te lo perdono!']],
     ['kenji','',['Juntos, hasta perder.','Together, even in defeat.','Ensemble, même dans la défaite.','Zusammen, selbst in der Niederlage.','就算输，也要在一起。','負ける時も、二人一緒だ。','Juntos, até na derrota.','Insieme, anche nella sconfitta.']]],
    [['daigo','',['Nadie toca al Rey.','No one touches the King.','Personne ne touche au Roi.','Niemand rührt den König an.','谁也别想碰国王。','王には指一本触れさせん。','Ninguém toca no Rei.','Nessuno tocca il Re.']],
     ['oniRey','ko daigo',['¡Daigo!','Daigo!','Daigo !','Daigo!','Daigo！','Daigo！','Daigo!','Daigo!']],
     ['oniRey','',['La corona pesa menos en el suelo.','The crown weighs less on the ground.','La couronne pèse moins lourd à terre.','Am Boden wiegt die Krone leichter.','王冠落地，反而轻了。','地に落ちた王冠は、軽いものだな。','A coroa pesa menos no chão.','La corona pesa meno a terra.']]],
    [['silva','',['El bosque no escucha a extraños.','The forest doesn’t listen to strangers.','La forêt n’écoute pas les étrangers.','Der Wald hört nicht auf Fremde.','森林不听外人的话。','森はよそ者の声を聞かない。','A floresta não escuta estranhos.','Il bosco non ascolta gli estranei.']],
     ['raiz silva ceniza','left 2/sec 16',['Ella nos pidió detenerte.','She asked us to stop you.','Elle nous a demandé de t’arrêter.','Sie bat uns, dich aufzuhalten.','是她让我们拦住你的。','彼女に、止めろと頼まれた。','Ela nos pediu para deter você.','Lei ci ha chiesto di fermarti.']],
     ['ceniza','',['Ya sabe que llegaste.','She knows you’re here.','Elle sait que tu es là.','Sie weiß, dass du da bist.','她已经知道你来了。','彼女はもう気づいている。','Ela já sabe que você chegou.','Sa già che sei qui.']]],
    [['zumbo','',['¡Zum!','Zum!','Zum !','Zum!','Zum！','Zum！','Zum!','Zum!']],
     ['volta brasa escarcha','sec 25',['¿Zumbo? ¿Tú con quién andas?','Zumbo? Who are you hanging out with?','Zumbo ? Avec qui tu traînes ?','Zumbo? Mit wem bist du denn unterwegs?','Zumbo？你跟谁混在一起？','Zumbo？誰と一緒にいるの？','Zumbo? Com quem você anda?','Zumbo? Con chi te ne vai in giro?']],
     ['zumbo','',['¡Zum, zum!','Zum, zum!','Zum, zum !','Zum, zum!','Zum，zum！','Zum、zum！','Zum, zum!','Zum, zum!']]],
    [['silva','',['No mires arriba.','Don’t look up.','Ne regarde pas en haut.','Schau nicht nach oben.','别往上看。','上を見るな。','Não olhe para cima.','Non guardare in alto.']],
     ['selene','ko any',['Suficiente.','Enough.','Ça suffit.','Genug.','够了。','もういい。','Basta.','Basta così.']],
     ['ceniza','',['Le interesas. Mala suerte.','You caught her eye. Bad luck.','Tu l’intéresses. Pas de chance.','Sie interessiert sich für dich. Pech.','她对你感兴趣。算你倒霉。','気に入られたね。運が悪い。','Ela se interessou por você. Que azar.','Le interessi. Che sfortuna.']]],
    [['zumbo','',['¡Zum!','Zum!','Zum !','Zum!','Zum！','Zum！','Zum!','Zum!']],
     ['raiz raizAbedul raizOtono silva ceniza','sec 45',['El bosque no se acaba.','The forest never ends.','La forêt n’a pas de fin.','Der Wald nimmt kein Ende.','森林没有尽头。','森に終わりはない。','A floresta não tem fim.','Il bosco non finisce mai.']],
     ['silva','',['Basta. Él ya despertó.','Enough. He’s awake now.','Assez. Il s’est réveillé.','Genug. Er ist erwacht.','够了。他已经醒了。','もういい。あの方が目を覚ました。','Chega. Ele já acordou.','Basta. Lui si è svegliato.']]],
    [['raizAnciano','',['¿Quién pisa mis raíces?','Who treads on my roots?','Qui marche sur mes racines ?','Wer tritt auf meine Wurzeln?','谁踩在我的根上？','わしの根を踏むのは誰だ？','Quem pisa nas minhas raízes?','Chi calpesta le mie radici?']],
     ['raizAnciano','life raizAnciano 50',['Hacía siglos que no florecía.','I hadn’t bloomed in centuries.','Je n’avais pas fleuri depuis des siècles.','Seit Jahrhunderten habe ich nicht geblüht.','我已几百年没有开花了。','花を咲かせるのは何百年ぶりか。','Fazia séculos que eu não florescia.','Non fiorivo da secoli.']],
     ['raizAnciano','',['La luna está enferma. Cúrala.','The moon is sick. Heal her.','La lune est malade. Guéris-la.','Der Mond ist krank. Heile ihn.','月亮病了。治好她。','月は病んでいる。癒やしてやれ。','A lua está doente. Cure-a.','La luna è malata. Guariscila.']]],
    [['loboNegro','',['Ella nos dio la noche.','She gave us the night.','Elle nous a donné la nuit.','Sie gab uns die Nacht.','是她赐予我们黑夜。','彼女が夜をくれた。','Ela nos deu a noite.','Lei ci ha dato la notte.']],
     ['cuervoNegro loboNegro leoNegro','left 2/sec 14',['Ya no recuerdo mi nombre.','I no longer remember my name.','Je ne me souviens plus de mon nom.','Ich weiß meinen Namen nicht mehr.','我已经不记得自己的名字了。','もう自分の名前も思い出せない。','Já não lembro meu nome.','Non ricordo più il mio nome.']],
     ['leoNegro','',['Tú también caerás.','You will fall too.','Toi aussi, tu tomberas.','Auch du wirst fallen.','你也会坠落的。','お前もいずれ落ちる。','Você também vai cair.','Anche tu cadrai.']]],
    [['aurelio','',['Estamos contigo.','We’re with you.','Nous sommes avec toi.','Wir sind bei dir.','我们与你同在。','私たちがついている。','Estamos com você.','Siamo con te.']],
     ['*','turned',['Perdóname.','Forgive me.','Pardonne-moi.','Verzeih mir.','原谅我。','許してくれ。','Me perdoe.','Perdonami.']],
     ['*','',['Ella me lo prometió todo.','She promised me everything.','Elle m’a tout promis.','Sie hat mir alles versprochen.','她许诺给我一切。','彼女はすべてを約束してくれた。','Ela me prometeu tudo.','Mi aveva promesso tutto.']]],
    [['zumboNoche','',['…','…','…','…','……','……','…','…']],
     ['zumboNoche','life zumboNoche 50',['Zum…','Zum…','Zum…','Zum…','Zum……','Zum……','Zum…','Zum…']],
     ['zumbo','',['¿Zum?','Zum?','Zum ?','Zum?','Zum？','Zum？','Zum?','Zum?']]],
    [['bruno','',['Mírame bien. Es la clase más difícil.','Watch closely. This is the hardest lesson.','Regarde bien. C’est la leçon la plus dure.','Sieh gut hin. Das ist die schwerste Lektion.','看好了。这是最难的一课。','よく見ておけ。一番難しい授業だ。','Olhe bem. É a aula mais difícil.','Guardami bene. È la lezione più difficile.']],
     ['bruno','life bruno 22',['Ahora te toca a ti.','Now it’s your turn.','Maintenant, c’est à toi.','Jetzt bist du dran.','现在轮到你了。','次はお前の番だ。','Agora é com você.','Ora tocca a te.']],
     ['loboNegro','',['Tu maestro sonreía.','Your master was smiling.','Ton maître souriait.','Dein Meister hat gelächelt.','你的师父当时在笑。','お前の師匠は笑っていた。','Seu mestre sorria.','Il tuo maestro sorrideva.']]],
    [['seleneEclipse','',['Te he visto desde el principio.','I’ve watched you from the start.','Je t’observe depuis le début.','Ich sehe dich von Anfang an.','我从一开始就在看着你。','最初からずっと見ていた。','Eu vejo você desde o início.','Ti osservo fin dall’inizio.']],
     ['seleneEclipse','rose',['¿Cómo te levantas?','How can you still get up?','Comment fais-tu pour te relever ?','Wie kannst du noch aufstehen?','你怎么还能站起来？','なぜ立ち上がれるの？','Como você se levanta?','Come fai a rialzarti?']],
     ['seleneEclipse','',['Entonces ven a buscarme.','Then come and find me.','Alors viens me chercher.','Dann komm und such mich.','那就来找我吧。','なら、私のもとへ来なさい。','Então venha me buscar.','Allora vieni a cercarmi.']]],
    [['rin','',['Ella es mía.','Leave her to me.','Laisse-la-moi.','Überlass sie mir.','把她交给我。','あの子は任せて。','Deixe ela comigo.','Lei lasciala a me.']],
     ['rin','life kitsuNoche 60',['¡Kitsu, soy yo!','Kitsu, it’s me!','Kitsu, c’est moi !','Kitsu, ich bin’s!','Kitsu，是我！','Kitsu、私だよ！','Kitsu, sou eu!','Kitsu, sono io!']],
     ['kitsu','',['¿Rin? Tuve un sueño horrible.','Rin? I had a terrible dream.','Rin ? J’ai fait un rêve affreux.','Rin? Ich hatte einen schrecklichen Traum.','Rin？我做了个可怕的梦。','Rin？ひどい夢を見てたの。','Rin? Tive um sonho horrível.','Rin? Ho fatto un sogno orribile.']]],
    [['aurelioNegro','',['Da la vuelta.','Turn back.','Fais demi-tour.','Kehr um.','回头吧。','引き返せ。','Dê meia-volta.','Torna indietro.']],
     ['elena','here elena',['¡Conozco esa guardia!','I know that stance!','Je connais cette garde !','Diese Haltung kenne ich!','我认得那个架势！','その構え、知っている！','Conheço essa guarda!','Conosco quella guardia!']],
     ['aurelio','',['Elena… perdónenme.','Elena… forgive me, both of you.','Elena… pardonnez-moi.','Elena… verzeiht mir.','Elena……你们原谅我吧。','Elena…二人とも、許してくれ。','Elena… me perdoem.','Elena… perdonatemi.']]],
    [['kenji','',['Hoy, una sola bandera.','Today, one single banner.','Aujourd’hui, un seul drapeau.','Heute nur eine Flagge.','今天，只有一面旗帜。','今日は、旗はひとつだ。','Hoje, uma só bandeira.','Oggi, una sola bandiera.']],
     ['elena kenji aurelio','left 5/sec 9',['¡Cúbreme, Hana!','Cover me, Hana!','Couvre-moi, Hana !','Gib mir Deckung, Hana!','Hana，掩护我！','Hana、援護して！','Me cubra, Hana!','Coprimi, Hana!']],
     ['aurelio','',['Así debió ser siempre.','It should always have been this way.','Ç’aurait toujours dû être ainsi.','So hätte es immer sein sollen.','本来就该一直这样。','ずっとこうあるべきだった。','Sempre deveria ter sido assim.','Doveva essere sempre così.']]],
    [['gorr','',['Quédate detrás de mí. O no.','Stay behind me. Or don’t.','Reste derrière moi. Ou pas.','Bleib hinter mir. Oder auch nicht.','躲在我身后。不躲也行。','俺の後ろにいろ。嫌ならいいが。','Fique atrás de mim. Ou não.','Stai dietro di me. Oppure no.']],
     ['gorr','sec 30',['¡Son de papel!','They’re made of paper!','Ils sont en papier !','Die sind ja aus Papier!','他们像纸糊的一样！','紙みたいな奴らだ！','São de papel!','Sono di carta!']],
     ['gorr','',['Buen equipo.','Good team.','Bonne équipe.','Gutes Team.','好搭档。','いいチームだ。','Boa equipe.','Bella squadra.']]],
    [['oni','',['Siete. ¿Seguro?','Seven of us. Are you sure?','Sept. Tu es sûr de toi ?','Sieben. Bist du sicher?','七个人。你确定？','七人だぞ。本気か？','Sete. Tem certeza?','Sette. Sei sicuro?']],
     ['escarcha ceniza oni','left 4',['¿No se cansa?','Doesn’t that one get tired?','Ça ne se fatigue jamais ?','Wird das denn nie müde?','难道不会累吗？','疲れないの？','Não cansa nunca?','Ma non si stanca mai?']],
     ['roca','',['Ya no pelea por orgullo.','That’s no longer about pride.','Ce n’est plus une question d’orgueil.','Hier geht es nicht mehr um Stolz.','这已经不是为了面子而战了。','もう意地で戦ってはいない。','Já não luta por orgulho.','Non combatte più per orgoglio.']]],
    [['raizAnciano','',['Solo soy un recuerdo.','I am only a memory.','Je ne suis qu’un souvenir.','Ich bin nur eine Erinnerung.','我只是一段回忆。','わしはただの記憶だ。','Sou só uma lembrança.','Sono solo un ricordo.']],
     ['oniRey','here oniRey',['Yo también.','So am I.','Moi aussi.','Ich auch.','我也是。','俺もだ。','Eu também.','Anch’io.']],
     ['aurelioNegro','',['Ve. Termina esto.','Go. End this.','Va. Finis-en.','Geh. Bring es zu Ende.','去吧。了结这一切。','行け。終わらせてこい。','Vá. Termine isto.','Va’. Metti fine a tutto questo.']]],
    [['seleneReina','',['Todos me dejaron sola.','Everyone left me alone.','Tout le monde m’a laissée seule.','Alle haben mich allein gelassen.','所有人都丢下了我。','みんな私を置いていった。','Todos me deixaram sozinha.','Mi hanno lasciata tutti sola.']],
     ['kai','here kai',['¡Aquí nadie pelea solo!','Nobody fights alone here!','Ici, personne ne se bat seul !','Hier kämpft niemand allein!','这里没有人孤军奋战！','ここでは誰も一人じゃない！','Aqui ninguém luta sozinho!','Qui nessuno combatte da solo!']],
     ['seleneReina','',['Por fin amanece.','Dawn at last.','L’aube, enfin.','Endlich wird es hell.','天终于亮了。','やっと、夜が明ける。','Enfim amanhece.','Finalmente l’alba.']]],
    [['kai','',['¡Hoy nadie cuenta los golpes!','No one’s counting punches today!','Aujourd’hui, on ne compte pas les coups !','Heute zählt keiner die Schläge!','今天没人数挨了几拳！','今日は何発殴っても数えない！','Hoje ninguém conta os golpes!','Oggi nessuno conta i colpi!']],
     ['gorr','sec 45',['¡Otra ronda!','Another round!','Encore une tournée !','Noch eine Runde!','再来一轮！','もう一丁！','Mais uma rodada!','Un altro giro!']],
     ['rin','',['Ve. Kai te espera donde siempre.','Go. Kai’s waiting at the usual place.','Va. Kai t’attend au même endroit.','Geh. Kai wartet, wo er immer wartet.','去吧。Kai在老地方等你。','行って。Kaiがいつもの場所で待ってる。','Vá. Kai espera você no lugar de sempre.','Va’. Kai ti aspetta al solito posto.']]],
    [['kaiCampeon','',['¿Otra vez tú? Perfecto.','You again? Perfect.','Encore toi ? Parfait.','Du schon wieder? Perfekt.','又是你？正好。','またお前か？ちょうどいい。','Você de novo? Perfeito.','Ancora tu? Perfetto.']],
     ['kaiCampeon','life kaiCampeon 50',['Algo cambió en ti.','Something has changed in you.','Quelque chose a changé en toi.','Etwas an dir ist anders.','你有些不一样了。','お前、どこか変わったな。','Algo mudou em você.','Qualcosa in te è cambiato.']],
     ['kaiCampeon','',['Mañana, la revancha.','Tomorrow, the rematch.','Demain, la revanche.','Morgen gibt’s die Revanche.','明天再战。','明日、再戦だ。','Amanhã, a revanche.','Domani, la rivincita.']]]
]);
const arenaPathSay=row=>row[Math.max(0,ARENA_MOBILE_LANGUAGE_CODES.indexOf(currentLanguage))]||row[0];
const arenaPathChapter=index=>ARENA_PLAY_PATH.slice(0,index+1).filter(s=>s.step).length-1;
const arenaPathWho=token=>{const [id,size]=String(token).split('*');return {id,size:Number(size)||0};};
const arenaPathList=text=>text?text.split(' ').map(arenaPathWho):[];
// Who stands there when a fight begins, for its card. Whoever arrives later is a surprise and stays out of it.
function arenaPathFaces(stage){return {me:arenaPathList(stage.with),x:[...arenaPathList(stage.foes),...arenaPathList(stage.idle).map(who=>({...who,hidden:true}))]};}
const arenaPathLives=stage=>stage.time||stage.last?0:Math.max(stage.lives||1,stage.theirs||1);
// What the running fight remembers. null outside the path.
let arenaPathFight=null;
function arenaPathStage(){return typeof arenaPlaySession!=='undefined'&&arenaPlaySession.kind==='path'&&arenaPlayGameActive()&&!arenaPlayShared()?ARENA_PLAY_PATH[arenaPlaySession.stage]||null:null;}
const arenaPathFind=id=>fighters.find(f=>f.castId===id);
// Whoever fell and is about to come back still counts.
const arenaPathIn=f=>!f.eliminated||!!f.playReturnAt;
const arenaPathStanding=side=>fighters.filter(f=>f.side===side&&arenaPathIn(f)&&!f.idle).length;
const arenaPathScore=side=>fighters.reduce((n,f)=>n+(f.side===side?f.kills||0:0),0);
// Out for good, now that this one is falling.
function arenaPathGone(f){const stage=arenaPathFight.stage;return !stage.time&&(!!stage.last||(f.joinsUsed||1)>=MAX_OPPORTUNITIES);}
const arenaPathSeconds=()=>arenaPathFight?(arenaSimulationTick-arenaPathFight.start)/60:0;
function arenaPathName(id){const [classKey,skin]=ARENA_PATH_CAST[id];return ArenaRender.pixelFighterLooks(classKey,skin)?.[0]||id;}
// The rule gives everyone the longest number of lives; whoever has fewer starts with some already spent.
function arenaPathGiveLives(stage,f,side=f.side){if(arenaPathLives(stage))f.joinsUsed=1+MAX_OPPORTUNITIES-(f.giant?1:f.isStreamer||side==='me'?stage.lives||1:stage.theirs||1);}
function arenaPathFighter({id,size},side,stage){
    const [classKey,skin,look]=ARENA_PATH_CAST[id],bot=BOT_ROSTER.find(b=>b.classKey===classKey&&b.skin===skin&&b.look===look);
    const f=new Fighter(bot.name,'tiktok',false,classKey);
    f.netSkin=skin;f.netLook=look;f.castId=id;f.castName=arenaPathName(id);f.side=stage.free?null:side;f.giant=size;if(size)f.radius=17.5*size;
    f.force=size?stage.force||1:0;
    arenaPathGiveLives(stage,f,side);
    f.maxHp=Math.round(f.maxHp*(size?stage.boss||1:side==='me'?stage.allyHp||1:stage.hp||1));f.hp=f.maxHp;
    return f;
}
// The cast takes the place of the bots of the count, before the round starts: the narrator already meets the right ones.
function arenaPathCast(stage){
    const me=fighters.find(f=>f.isStreamer);if(!me)return;
    arenaPathFight={stage,start:arenaSimulationTick,done:new Set(),wave:0,due:0,risen:false,ended:false,traitor:null,leaving:null,talk:{due:[],said:[],free:0}};
    fighters=[me,...arenaPathList(stage.with).map(who=>arenaPathFighter(who,'me',stage)),...arenaPathList(stage.foes).map(who=>arenaPathFighter(who,'x',stage)),
        ...arenaPathList(stage.idle).map(who=>Object.assign(arenaPathFighter(who,'x',stage),{idle:true,castName:'???'}))];
    me.side=stage.free?null:'me';
    arenaFixed.play=stage.on==='rotate'?'':stage.on;totalParticipants=fighters.length;
}
// Your side starts on the left and the others on the right; whoever only looks on stands on the top platform.
function arenaPathPlace(stage){
    if(activeMode==='1v1'||stage.free)return;
    const row=(list,from,step)=>list.forEach((f,i)=>{
        f.facing=step>0?-1:1;
        if(activeMode==='iso'){
            const line=Math.floor(i/3),spot=i%3-1;
            f.x=ISOMETRIC_ARENA.centerX+Math.sign(step)*(95+line*85+Math.abs(spot)*14);f.y=ISOMETRIC_ARENA.centerY+spot*78-f.radius*.85;f.z=0;
        }else{f.x=WORLD_W*(from+step*i);f.y=WORLD_H*.79-f.radius;}
    });
    const mine=fighters.filter(f=>f.side==='me'),foes=fighters.filter(f=>f.side==='x'&&!f.idle);
    row(mine,.4,-Math.min(.06,.16/Math.max(1,mine.length-1)));row(foes,.6,Math.min(.06,.2/Math.max(1,foes.length-1)));
    for(const f of fighters)if(f.idle){f.x=WORLD_W*.51;f.y=WORLD_H*.44-f.radius-2;f.facing=-1;}
}
function arenaPathStarted(stage){
    const me=arenaPlayMe();if(!me||!arenaPathFight)return;
    arenaPathStyle();arenaPathIntro(stage);
    for(const f of fighters)arenaPathGiveLives(stage,f); // the start of the round counts everybody's first life again
    const grace=Math.round((stage.grace??3)*60);
    me.immunityTimer=grace;arenaPlayGraceUntil=arenaSimulationTick+grace;arenaPathPlace(stage);
    if(stage.mod){
        arenaRoundModKey=stage.mod;arenaRoundMod=ARENA_ROUND_MODS[stage.mod];
        if(arenaRoundMod.startEnergy!=null)for(const f of fighters)f.energy=Math.max(f.energy,arenaRoundMod.startEnergy);
    }
}
function arenaPathPuff(f){for(let i=0;i<18;i++)spawnParticle(f.x,f.y-(f.z||0),f.color,4.5,30);}
const ARENA_PATH_ACTS={
    // From above, on the side of its own people, with a moment in which nothing can hit it.
    arrive(stage,token,side){
        const who=arenaPathWho(token),f=arenaPathFighter(who,side,stage);if(fighters.some(o=>o.castId===who.id&&!o.eliminated))return;
        f.arrivedAt=arenaSimulationTick;fighters.push(f);totalParticipants=Math.max(totalParticipants,fighters.length);const n=fighters.filter(o=>o.side===side&&!o.eliminated).length,way=side==='me'?-1:1;
        ArenaCore.resetLife(f,{round:true,energy:45});arenaPathGiveLives(stage,f,side);f.respawnSafe=70;f.aiSpecialCooldown=150;f.facing=-way;
        if(activeMode==='iso'){f.x=ISOMETRIC_ARENA.centerX+way*(70+n%3*45);f.y=ISOMETRIC_ARENA.centerY-f.radius*.85+(n%3-1)*50;f.z=ARENA_RETURN.isoZ;}
        else{f.x=WORLD_W*(.5+way*(.1+n%4*.05));f.y=Math.max(ARENA_RETURN.smashY,f.radius+4);}
        arenaPathPuff(f);if(f.giant)screenShake=Math.max(screenShake,14);
        playSound('powerup');evaluateArenaMode(false);refreshArenaRosterUI();
    },
    rage(stage,id){const f=arenaPathFind(id);if(!f||f.eliminated)return;f.berserkTimer=1e6;if(f.giant)f.force*=.75;f.energy=Math.max(f.energy,70);arenaPathPuff(f);screenShake=Math.max(screenShake,10);playSound('hype');},
    // PolKent: more than one may turn on you, and nobody knows who. One or two of those still standing, drawn in every fight.
    betray(stage,...ids){
        const near=ids.map(arenaPathFind).filter(f=>f&&!f.eliminated&&f!==arenaPathFight.falling).map(f=>[Math.random(),f]).sort((a,b)=>a[0]-b[0]).map(row=>row[1]);
        arenaPathFight.traitor=near[0]?.castId||null;
        for(const f of near.slice(0,Math.random()<.5?1:2))ARENA_PATH_ACTS.side(stage,f.castId,'x');
    },
    side(stage,id,side){const f=arenaPathFind(id);if(!f||f.eliminated)return;f.side=side;if(side==='x')f.maxHp=Math.round(f.maxHp/(stage.allyHp||1)*.8);f.hp=Math.min(f.maxHp,Math.max(f.hp,f.maxHp*.6));f.energy=Math.max(f.energy,60);f.aiSwingAt=null;arenaPathPuff(f);screenShake=Math.max(screenShake,10);playSound('transition');},
    look(stage,id,look){const f=arenaPathFind(id);if(!f)return;f.netLook=Number(look);arenaPathPuff(f);playSound('transition');},
    // With time to say its line first.
    leave(stage,id){arenaPathFight.leaving={id,at:arenaSimulationTick+190};}
};
function arenaPathLeave(){
    const go=arenaPathFight.leaving,f=go&&arenaSimulationTick>=go.at?arenaPathFind(go.id):null;if(!f)return;
    arenaPathFight.leaving=null;arenaPathPuff(f);fighters=fighters.filter(o=>o!==f);playSound('transition');refreshArenaRosterUI();
}
function arenaPathWhen(text,fallen){
    const [kind,a,b]=text.split(' ');
    if(kind==='sec')return arenaPathSeconds()>=Number(a);
    if(kind==='left')return arenaPathStanding('x')-(fallen?.side==='x'&&!fallen.eliminated&&arenaPathGone(fallen)?1:0)<=Number(a);
    if(kind==='ko')return !!fallen&&!fallen.isStreamer&&arenaPathGone(fallen)&&(a==='any'||fallen.castId===a);
    const fight=arenaPathFight,me=arenaPlayMe();
    // The betrayal cannot wait until nobody is left to do it.
    if(kind==='mates')return fighters.filter(f=>f.side==='me'&&!f.isStreamer&&f!==fallen&&arenaPathIn(f)).length<=Number(a);
    if(kind==='here'){const f=arenaPathFind(a);return !!f&&!f.eliminated&&arenaSimulationTick-(f.arrivedAt||0)>50;}
    if(kind==='turned')return !!fight.traitor;
    if(kind==='rose')return fight.risen&&!me?.eliminated&&!(me?.downTimer>0);
    if(kind==='up'){if(me&&(me.eliminated||me.downTimer>0))fight.down=true;return !!fight.down&&!!me&&!me.eliminated&&!(me.downTimer>0);}
    const f=arenaPathFind(a);return !!f&&(f===fallen||f.eliminated||f.hp<=f.maxHp*Number(b)/100); // life
}
// ----- The lines. One waits for whoever says it and for the one before, and is dropped when its moment is gone. -----
const ARENA_PATH_TALK_AT=246; // when the title card has left
function arenaPathSpeaker(who,fallen=null){
    const ok=f=>f&&f!==fallen&&!f.eliminated&&!(f.fallDrop>0);
    if(who!=='*')return who.split(' ').map(arenaPathFind).find(ok)||null;
    const traitor=arenaPathFight.traitor;return traitor?[arenaPathFind(traitor)].find(ok)||null:fighters.find(f=>f.side==='x'&&!f.idle&&ok(f))||null;
}
function arenaPathTalk(fallen=null){
    const fight=arenaPathFight,now=arenaSimulationTick,lines=ARENA_PATH_TALK[ARENA_PLAY_PATH.indexOf(fight?.stage)],talk=fight?.talk;if(!lines)return;
    if(talk.due[0]==null&&now-fight.start>=ARENA_PATH_TALK_AT)talk.due[0]=now;
    if(talk.due[1]==null&&lines[1][1].split('/').some(when=>arenaPathWhen(when,fallen)))talk.due[1]=now;
    for(const i of [0,1]){
        if(talk.due[i]==null||talk.said[i]||i&&!talk.said[0]&&now-fight.start<ARENA_PATH_TALK_AT+10||now<talk.free)continue;
        const f=arenaPathSpeaker(lines[i][0],fallen);
        if(f){talk.said[i]=true;talk.free=now+170;arenaPathBubble(f,arenaPathSay(lines[i][2]));}
        else if(now-talk.due[i]>300)talk.said[i]=true;
    }
}
// The last word goes on the result, because whoever says it is usually on the floor.
function arenaPathLastWord(index){
    const [who,,row]=ARENA_PATH_TALK[index][2],id=who==='*'?arenaPathFight?.traitor:who;if(!id)return '';
    return '<p class="arena-path-word" data-no-translate>'+arenaPathFaceHTML({id},false)+'<span><small>'+escapeHTML(arenaPathName(id))+'</small>'+escapeHTML(arenaPathSay(row))+'</span></p>';
}
// fallen: whoever is being knocked out right now; what depends on it happens before the engine counts who is left.
function arenaPathEvents(fallen=null){
    const fight=arenaPathFight;if(!fight||fight.ended||gameState!=='COMBAT')return;
    (fight.stage.events||[]).forEach(([when,...acts],i)=>{
        if(fight.done.has(i)||!when.split('/').some(one=>arenaPathWhen(one,fallen)))return;
        fight.done.add(i);fight.falling=fallen;
        for(const act of acts){const [verb,...rest]=act.split(' ');ARENA_PATH_ACTS[verb](fight.stage,...rest);}
    });
    arenaPathTalk(fallen);if(fight.leaving)arenaPathLeave();
    if(fallen&&fallen.side==='x'&&fight.stage.wave)fight.due=arenaSimulationTick+70;
}
function arenaPathWave(stage){
    const fight=arenaPathFight,list=arenaPathList(stage.wave);if(!list.length||!fight.due||arenaSimulationTick<fight.due)return;
    fight.due=0;
    // Two at the start, three in the second half.
    const want=arenaPathSeconds()>stage.last/2?3:2;
    for(let n=0;n<list.length&&arenaPathStanding('x')<want;n++){
        const who=list[fight.wave++%list.length];if(fighters.some(f=>f.castId===who.id&&!f.eliminated))continue;
        fighters=fighters.filter(f=>f.castId!==who.id); // whoever fell and comes back is not two people
        ARENA_PATH_ACTS.arrive(stage,who.id,'x');
    }
}
function arenaPathEnd(){
    const fight=arenaPathFight;if(!fight||fight.ended||fight.stage.free||koSequenceActive||arenaDoubleKO||gameState!=='COMBAT')return;
    const me=arenaPlayMe();
    // Your fall ends the fight, whoever is left with you. Without rivals, it is won.
    if(!me||!arenaPathIn(me)){
        fight.ended=true;const best=fighters.filter(f=>f.side==='x'&&arenaPathIn(f)&&!f.idle).sort((a,b)=>b.hp-a.hp)[0]||null;triggerFinalKOSequence(best,'');
    }else if(!arenaPathStanding('x')&&!fight.stage.wave&&!fight.stage.time){fight.ended=true;triggerFinalKOSequence(me,'');}
}
let arenaPathBubble=()=>{};
function arenaPathRise(me){
    arenaPathFight.risen=true;
    const out=activeMode==='iso'?me.fallDrop>0||getIsometricArenaPosition(me).outside:(me.x<STAGE_LEFT||me.x>STAGE_RIGHT||me.y>WORLD_H*.79);
    ArenaCore.resetLife(me,{energy:100});me.hp=Math.round(me.maxHp*.6);if(out)arenaPlaceReturning(me);
    me.respawnSafe=130;me.berserkTimer=600;if(!out)me.downTimer=55;
    arenaPathPuff(me);skyFlashTimer=Math.max(skyFlashTimer,12);skyFlashColor='#f5b83d';screenShake=Math.max(screenShake,18);playSound('hype');
}
{
    const prepare=prepareArenaBossRound,ko=handleFighterKO,tick=arenaPlayReturnsTick,back=arenaPlayCanReturn,finish=triggerFinalKOSequence,
        moment=arenaBotMoment,bubble=showFighterSpeechBubble,ready=arenaBotReady,care=arenaBotCare,supers=arenaAiSupersInPlay,rings=drawArenaTeamRings,lobby=openLobby,bossBar=renderArenaBossBar;
    prepareArenaBossRound=function(){const out=prepare.apply(this,arguments),stage=arenaPathStage();arenaPathFight=null;if(stage&&arenaPlayStarting)arenaPathCast(stage);return out;};
    openLobby=function(){arenaPathFight=null;arenaPathIntroOff();return lobby.apply(this,arguments);};
    handleFighterKO=function(victim){
        const fight=arenaPathFight;if(!fight||victim.eliminated||koSequenceActive||gameState!=='COMBAT')return ko.apply(this,arguments);
        if(victim.isStreamer&&fight.stage.rise&&!fight.risen){arenaPathRise(victim);return;}
        arenaPathEvents(victim);
        const out=ko.apply(this,arguments);arenaPathEnd();return out;
    };
    arenaPlayReturnsTick=function(){
        const out=tick.apply(this,arguments),fight=arenaPathFight;
        if(!fight||gameState!=='COMBAT'||koSequenceActive)return out;
        if(fight.stage.event&&activeMode==='iso'&&!arenaEvent.kind)arenaEvent.clock=Math.max(arenaEvent.clock,ARENA_MOVES.eventEvery-540);
        arenaPathEvents();if(fight.stage.wave){if(!fight.due&&arenaPathStanding('x')<2)fight.due=arenaSimulationTick+70;arenaPathWave(fight.stage);}
        if(fight.stage.shrink&&activeMode==='iso')Object.assign(arenaEvent,{kind:'shrink',last:'shrink',warn:0,timer:1e6,scale:Math.max(.42,1-Math.max(0,arenaPathSeconds()-5)*.007)});
        arenaPathEnd();return out;
    };
    arenaPlayCanReturn=function(f){return arenaPathFight&&(arenaPathFight.stage.last||f?.idle)?false:back.apply(this,arguments);};
    // At 00:00: holding out is a win; between two sides, the one with more knockouts wins and a tie is nobody's.
    triggerFinalKOSequence=function(winner,text,title,reason){
        const me=arenaPathFight&&reason==='timed'?arenaPlayMe():null,stage=arenaPathFight?.stage;
        if(!me||stage.free)return finish.apply(this,arguments);
        if(stage.last)return finish.call(this,me.eliminated?winner:me,text,title,reason);
        const mine=arenaPathScore('me'),theirs=arenaPathScore('x'),best=fighters.filter(f=>f.side==='x').sort(ArenaCore.compareTimed)[0];
        return finish.call(this,mine>theirs?me:mine<theirs?best:null,'⏰ '+mine+' – '+theirs,title,reason);
    };
    // Between two sides by time, the bar of the bosses shows the score: teal is yours.
    renderArenaBossBar=function(){
        const stage=gameState==='COMBAT'?arenaPathFight?.stage:null;
        // In the duel the giant already has its life next to yours.
        if(stage&&activeMode==='1v1'){if(arenaBossBar.key!=='duel'){arenaBossBar.key='duel';for(const sfx of ['16','9']){const bar=document.getElementById('arenaBossBar'+sfx);if(bar)bar.hidden=true;}}return;}
        const score=!!stage?.time&&!stage.free;
        for(const sfx of ['16','9']){const list=document.getElementById('arenaBossBar'+sfx)?.classList;if(!list)continue;if(list.contains('is-score')!==score)list.toggle('is-score',score);if(list.contains('is-path')!==!!stage)list.toggle('is-path',!!stage);}
        if(!score)return bossBar.apply(this,arguments);
        const mine=arenaPathScore('me'),theirs=arenaPathScore('x'),key='path|'+mine+'|'+theirs;if(arenaBossBar.key===key)return;arenaBossBar.key=key;
        for(const sfx of ['16','9']){
            const bar=document.getElementById('arenaBossBar'+sfx);if(!bar)continue;
            bar.hidden=false;bar.classList.remove('is-low');writeArenaHudWidth(bar.querySelector('i'),mine+theirs?mine/(mine+theirs)*100:50);
            for(const [part,text] of [['name',String(mine)],['life',String(theirs)],['rivals',''],['best','']])writeArenaHudText(bar.querySelector('[data-boss-'+part+']'),text);
        }
    };
    // Only the lines of the story go over their heads.
    arenaPathBubble=(f,text)=>bubble(f,text,true);
    arenaBotMoment=function(){return arenaPathFight?false:moment.apply(this,arguments);};
    showFighterSpeechBubble=function(){if(!arenaPathFight)bubble.apply(this,arguments);};
    arenaBotReady=function(f,target){
        const before=f.aiSwingAt,out=ready.apply(this,arguments),skill=arenaPathFight&&f.side!=='me'?arenaPathFight.stage.skill||0:0;
        if(skill&&f.aiSwingAt!=null&&f.aiSwingAt!==before)f.aiSwingAt=arenaSimulationTick+Math.round((f.aiSwingAt-arenaSimulationTick)*(1-skill*.7));
        return out;
    };
    arenaEventWanted=function(){return arenaPathFight?.stage.event||null;};
    arenaBotCare=function(){return care()+(arenaPathFight?.stage.skill||0)*.8;};
    arenaAiSupersInPlay=function(f=null){return !!arenaPathFight&&arenaClassPowersAllowed()||supers(f);};
    // Teal corners under whoever fights at your side.
    drawArenaTeamRings=function(ctx,bounds,zoom,seen){
        if(!arenaPathFight||gameState!=='COMBAT')return rings.apply(this,arguments);
        ctx.save();ctx.globalAlpha=.9;
        for(const f of seen)if(f.side==='me'&&!f.isStreamer&&!f.eliminated&&!(f.fallDrop>0))ArenaRender.pixelFloorMark(ctx,f.x,f.y+f.radius*.9,f.radius*1.3,f.radius*.44,Math.max(2,3/zoom),'#5fd8c4');
        ctx.restore();
    };
}
// ----- The list: a number, the faces, the stage and its rule, and the stars. -----
const ARENA_PATH_CSS=`#arenaPlayStages .arena-play-stage{grid-template-columns:34px minmax(0,1fr) auto}#arenaPlayStages .arena-path-step{grid-column:1/-1;margin:10px 2px 2px;line-height:1}.arena-path-step small{display:block;font:600 12px/1.3 Inter,system-ui,sans-serif;color:#b3a991}.arena-path-step strong{font-weight:400;font-size:28px;color:var(--g-teal)}.arena-path-step.is-dark{opacity:.45}
.arena-play-stage[data-boss]{background:#4a2320}.arena-play-stage[data-boss][data-focus]{background:#5e2c25}
.arena-path-face[data-hidden]{filter:brightness(0)}.arena-path-faces{margin-top:6px;display:flex;flex-wrap:wrap;align-items:center;gap:3px}.arena-path-faces em{padding:0 2px;font-size:15px}
.arena-path-face{--z:34px;flex:none;width:var(--z);height:var(--z);background-size:calc(var(--z)*20) auto;background-position:calc(var(--z)*var(--x)*-1) calc(var(--z)*var(--y)*-1);image-rendering:pixelated;border:2px solid var(--g-ink);box-sizing:content-box}
.arena-path-word{display:flex;align-items:center;gap:10px;text-align:left;font-size:24px;line-height:1.05;color:#efe6d2}.arena-path-word small{display:block;font-size:17px;color:#a79dbb}
.arena-path-face[data-me]{border-color:var(--g-teal)}.arena-path-face[data-giant]{--z:46px}.arena-path-rule{font-size:19px;line-height:1;color:var(--g-gold-lit)}
.arena-play-stage.is-dark{background:#0d0a12;opacity:.75}.arena-play-stage.is-dark b,.arena-play-stage.is-dark i{opacity:.45}
.arena-boss-bar.is-score .arena-boss-track{background:#e2603a}.arena-boss-bar.is-score .arena-boss-track i{background:#5fd8c4;box-shadow:inset 0 .28em 0 #a5f2e4}.arena-boss-bar.is-score .ai,.arena-boss-bar.is-score p{display:none}
.arena-boss-bar.is-path span,.arena-boss-bar.is-path p{display:none}.arena-boss-bar.is-path strong{margin-left:auto}#viewport16x9 .arena-boss-bar.is-path>div:first-child{padding-left:88px}
#arenaPathIntro{position:fixed;z-index:60;left:50%;top:25%;width:max-content;max-width:min(88vw,560px);padding:5px 16px 6px;transform:translate(-50%,-12px);border:3px solid #0d0b12;outline:2px solid #f5b83d;outline-offset:-5px;background:rgba(22,20,30,.94);color:#efe6d2;text-align:center;font-family:"Jersey 15",Impact,sans-serif;line-height:1.05;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .25s,transform .25s,visibility .25s}
#arenaPathIntro.is-on{opacity:1;visibility:visible;transform:translate(-50%,0)}
#arenaPathIntro>*{display:block}#arenaPathIntro small{font-size:14px;color:#5fd8c4}#arenaPathIntro strong{font-weight:400;font-size:clamp(22px,4.4vmin,34px);color:#ffd98a}#arenaPathIntro span{font-size:clamp(15px,2.6vmin,20px)}#arenaPathIntro em{margin-top:3px;font-style:normal;font-size:16px;color:#ff9a6b}
@media(orientation:portrait){#arenaPathIntro{top:21%}}`;
function arenaPathFaceHTML({id,size,hidden},mine){
    const [classKey,skin,look]=ARENA_PATH_CAST[id],n=(ARENA_FACES.classes.indexOf(classKey)*4+skin)*5+look;
    return '<span class="arena-path-face"'+(mine?' data-me':'')+(size?' data-giant':'')+(hidden?' data-hidden':'')+' style="--x:'+n%ARENA_FACES.cols+';--y:'+Math.floor(n/ARENA_FACES.cols)+'"></span>';
}
const ARENA_PATH_STAGES=Object.freeze({rotate:'🔄','1v1':'🥊',smash:'⚡',iso:'🏟️'});
// The stage and its rule. What makes a fight odd is not told here: it is found out inside.
function arenaPathRules(stage){return [ARENA_PATH_STAGES[stage.on],stage.last?'':stage.time?'⏱ '+stage.time:'❤️ '+(stage.lives||1),stage.mod?{powers:'🔥',push:'🌪',damage:'💥',speed:'💨'}[stage.mod]:''].filter(Boolean).join(' ');}
// PolKent: the story is unlocked by playing. A fight that was not reached yet is a dark tile with its number and nothing else.
function arenaPathStageHTML(stage,index,{open,stars,next}){
    const t=arenaMobileText,{me,x}=arenaPathFaces(stage),names=list=>list.map(who=>who.hidden?'???':arenaPathName(who.id)).join(', '),chapter=arenaPathChapter(index);
    const step=stage.step?'<div class="arena-path-step'+(open?'':' is-dark')+'"><small>'+t('Capítulo')+' '+(chapter+1)+'</small>'+(open?'<strong>'+escapeHTML(arenaPathSay(ARENA_PATH_CHAPTERS[chapter]))+'</strong>':'')+'</div>':'';
    if(!open)return step+'<button type="button" class="arena-play-stage is-dark" data-play-stage="'+index+'" aria-label="'+escapeHTML(t('Pelea')+' '+(index+1))+' 🔒" disabled><b>'+(index+1)+'</b><span></span><i>🔒</i></button>';
    const [title,line]=ARENA_PATH_TITLES[index].map(arenaPathSay),label=t('Pelea')+' '+(index+1)+'. '+title+'. '+line+' '+(me.length?names(me)+' vs ':'')+names(x)+'. '+stars+' / 3';
    return step+'<button type="button" class="arena-play-stage" data-play-stage="'+index+'" aria-label="'+escapeHTML(label)+'"'+(next?' data-focus':'')+(/\*/.test(stage.foes)||stage.final?' data-boss':'')+'><b>'+(index+1)+'</b>'
        +'<span><strong>'+escapeHTML(title)+'</strong><small>'+escapeHTML(line)+'</small><span class="arena-path-faces">'+(me.length?me.map(who=>arenaPathFaceHTML(who,true)).join('')+'<em>vs</em>':'')+x.map(who=>arenaPathFaceHTML(who,false)).join('')+'<span class="arena-path-rule">'+arenaPathRules(stage)+'</span></span></span>'
        +'<i>'+arenaPlayStarText(stars)+'</i></button>';
}
// The title over the fight as it begins, and what to do when it is not simply winning. It covers no button and takes no touch.
let arenaPathIntroTimer=null;
function arenaPathIntro(stage){
    const index=ARENA_PLAY_PATH.indexOf(stage),[title,line]=ARENA_PATH_TITLES[index].map(arenaPathSay),goal=stage.last||stage.time?arenaPlayGoal(stage):'';
    let box=document.getElementById('arenaPathIntro');if(!box){box=document.createElement('div');box.id='arenaPathIntro';box.setAttribute('role','status');box.dataset.noTranslate='';document.body.append(box);}
    box.innerHTML='<small>'+escapeHTML(stage.step?arenaMobileText('Capítulo')+' '+(arenaPathChapter(index)+1)+' · '+arenaPathSay(ARENA_PATH_CHAPTERS[arenaPathChapter(index)]):arenaMobileText('Pelea')+' '+(index+1))+'</small><strong>'+escapeHTML(title)+'</strong><span>'+escapeHTML(line)+'</span>'+(goal?'<em>'+escapeHTML(goal)+'</em>':'');
    box.classList.remove('is-on');void box.offsetWidth;box.classList.add('is-on');
    arenaPathIntroPlace(box);requestAnimationFrame(()=>arenaPathIntroPlace(box));
    clearTimeout(arenaPathIntroTimer);arenaPathIntroTimer=setTimeout(arenaPathIntroOff,4000);
}
// Right under the bars of the duel (in portrait, also under the narrator, who speaks there): it hides neither them nor the fighters.
function arenaPathIntroPlace(box){
    const bars=[...document.querySelectorAll('#hud1v1Bars9,#hud1v1Bars16')].map(n=>n.getBoundingClientRect()).find(r=>r.width&&r.bottom>0&&r.top<innerHeight*.4);
    box.style.top=bars?Math.round(bars.bottom+(innerHeight>innerWidth?66:10))+'px':'';
}
function arenaPathIntroOff(){clearTimeout(arenaPathIntroTimer);document.getElementById('arenaPathIntro')?.classList.remove('is-on');}
function arenaPathStyle(){
    if(document.getElementById('arenaPathStyle'))return;
    const style=document.createElement('style');style.id='arenaPathStyle';style.textContent=ARENA_PATH_CSS+'.arena-path-face{background-image:url("'+ARENA_FACES.src+'")}';document.head.append(style);
}
