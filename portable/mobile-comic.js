// PolKent: a level that teaches without saying a button. Gorr and Zumbo stand still until you do something, talk to whoever is behind
// the screen and joke about what went wrong. Only the stages and the cast that already exist, no new objects: every situation is made
// by the two of them, who move with the same buttons as a friend would (f.netCtl). The round is a fight without an end.
// The script: https://claude.ai/artifact/5x63ADDwD1gjWGchEiAYLJ
const ARENA_COMIC=Object.freeze({idle:360,demo:900,hint:1800,fails:3,hintFails:6,stuck:1500,hintStuck:2700});
const ARENA_COMIC_ZUM='¡Zum!';
// Who waits in the line, all of them from the cast of the Camino. The first one is the last to leave.
const ARENA_COMIC_LINE=['lobo','bruno','mara','rin','petra','silva','kenji','elena'],ARENA_COMIC_RING=[118,78];
// Every word of the prologue, menus included, in the eight languages: es, en, fr, de, zh, ja, pt, it.
const ARENA_COMIC_TEXT=Object.freeze([
    ["¡Zum!","Zoom!","Zoum !","Zumm!","嗞！","ズム！","Zum!","Zum!"],
    ["¡Zum, zum!","Zoom, zoom!","Zoum, zoum !","Zumm, zumm!","嗞，嗞！","ズム、ズム！","Zum, zum!","Zum, zum!"],
    ["¡Zum, zum, zum!","Zoom, zoom, zoom!","Zoum, zoum, zoum !","Zumm, zumm, zumm!","嗞，嗞，嗞！","ズム、ズム、ズム！","Zum, zum, zum!","Zum, zum, zum!"],
    ["¡Zum…!","Zoom…!","Zoum… !","Zumm…!","嗞……！","ズム…！","Zum…!","Zum…!"],
    ["¡ZUUUM!","ZOOOOM!","ZOOOUM !","ZUUUMM!","嗞嗞嗞！","ズゥーム！","ZUUUM!","ZUUUM!"],
    ["Volviste. Zumbo ya estaba repartiendo tus cosas.","You're back. Zumbo was already giving your things away.","Te revoilà. Zumbo distribuait déjà tes affaires.","Du bist zurück. Zumbo hat schon deine Sachen verteilt.","你回来了。Zumbo 都开始分你的东西了。","戻ってきたか。Zumboがもう君の荷物を配ってたぞ。","Você voltou. O Zumbo já estava distribuindo suas coisas.","Rieccoti. Zumbo stava già regalando la tua roba."],
    ["Zumbo pregunta si se colgó el juego.","Zumbo wants to know if the game froze.","Zumbo demande si le jeu a planté.","Zumbo fragt, ob das Spiel hängt.","Zumbo 问游戏是不是卡住了。","ゲームが固まったのかとZumboが聞いてる。","O Zumbo quer saber se o jogo travou.","Zumbo chiede se il gioco si è bloccato."],
    ["Dice que no. Que hay alguien ahí.","He says no. He says someone's there.","Il dit que non. Qu'il y a quelqu'un.","Er sagt nein. Da sei jemand.","他说没有。他说那边有人。","違うって。そこに誰かいるって。","Ele diz que não. Que tem alguém aí.","Dice di no. Che lì c'è qualcuno."],
    ["Sí, te hablo a ti. Las manos. Hola.","Yes, I'm talking to you. Hands. Hello.","Oui, c'est à toi que je parle. Les mains. Bonjour.","Ja, ich rede mit dir. Die Hände. Hallo.","对，说的就是你。那双手。你好。","そう、君に言ってる。その手。やあ。","Sim, estou falando com você. As mãos. Oi.","Sì, parlo con te. Le mani. Ciao."],
    ["Sí, te hablo a ti. El dedo. Hola.","Yes, I'm talking to you. The finger. Hello.","Oui, c'est à toi que je parle. Le doigt. Bonjour.","Ja, ich rede mit dir. Der Finger. Hallo.","对，说的就是你。那根手指。你好。","そう、君に言ってる。その指。やあ。","Sim, estou falando com você. O dedo. Oi.","Sì, parlo con te. Il dito. Ciao."],
    ["Tómate tu tiempo. A mí me pagan por hora.","Take your time. I get paid by the hour.","Prends ton temps. Je suis payé à l'heure.","Lass dir Zeit. Ich werde pro Stunde bezahlt.","慢慢来。我是按小时拿钱的。","ごゆっくり。こっちは時給だから。","Fique à vontade. Eu ganho por hora.","Fai con calma. Mi pagano a ore."],
    ["¿Otra vez? ¿Tan bien lo hicimos?","Again? Were we that good?","Encore ? On était si bons que ça ?","Schon wieder? Waren wir so gut?","又来？我们演得有那么好吗？","また？そんなに良かった？","De novo? Fomos tão bem assim?","Di nuovo? Siamo stati così bravi?"],
    ["El aire no te hizo nada.","The air did nothing to you.","L'air ne t'a rien fait.","Die Luft hat dir nichts getan.","空气又没惹你。","空気は何もしてないぞ。","O ar não te fez nada.","L'aria non ti ha fatto niente."],
    ["¡Se mueve! Zumbo, me debes una moneda.","It moves! Zumbo, you owe me a coin.","Ça bouge ! Zumbo, tu me dois une pièce.","Es bewegt sich! Zumbo, du schuldest mir eine Münze.","动了！Zumbo，你欠我一枚硬币。","動いた！Zumbo、コイン1枚貸しだ。","Se mexeu! Zumbo, você me deve uma moeda.","Si muove! Zumbo, mi devi una moneta."],
    ["Bienvenido a la puerta del torneo. Nadie entra sin examen. Yo no lo inventé. Bueno, sí.","Welcome to the tournament gate. Nobody gets in without a test. I didn't make that up. Well, I did.","Voici la porte du tournoi. Personne n'entre sans examen. Ce n'est pas moi qui l'ai inventé. Bon, si.","Willkommen am Tor des Turniers. Ohne Prüfung kommt keiner rein. Hab ich mir nicht ausgedacht. Na gut, doch.","欢迎来到大赛的大门。不考试谁也别想进。这规矩不是我定的。好吧，是我。","大会の門へようこそ。試験なしでは誰も通さない。俺が決めたんじゃない。いや、俺だ。","Este é o portão do torneio. Ninguém entra sem exame. Não fui eu que inventei. Tá, fui eu.","Ecco la porta del torneo. Nessuno entra senza esame. Non l'ho inventato io. Be', sì."],
    ["Él mide la mitad que tú y ya está arriba. Solo digo eso.","He's half your size and he's already up there. Just saying.","Il fait la moitié de ta taille et il est déjà là-haut. Je dis ça, je dis rien.","Er ist halb so groß wie du und schon oben. Ich mein ja nur.","他只有你一半高，已经在上面了。我就说说。","君の半分の背丈で、もう上にいる。言ってみただけ。","Ele tem metade do seu tamanho e já está lá em cima. Só digo isso.","È alto la metà di te ed è già lassù. Dico solo questo."],
    ["Había escaleras. Eran muy caras.","There used to be stairs. Too expensive.","Il y avait un escalier. Trop cher.","Es gab mal eine Treppe. War zu teuer.","以前有楼梯。太贵了。","昔は階段があった。高すぎた。","Tinha escada. Era muito cara.","C'erano le scale. Costavano troppo."],
    ["Casi. Bueno, no. Pero qué bonito gesto.","Almost. Well, no. Lovely gesture, though.","Presque. Enfin, non. Mais joli geste.","Fast. Na ja, nein. Aber schöne Geste.","差一点。好吧，差很多。不过姿势很美。","惜しい。いや、全然。でもいい形だった。","Quase. Bom, não. Mas que gesto bonito.","Quasi. Be', no. Ma che bel gesto."],
    ["Estás debajo. Bien. Ya tienes la mitad.","You're right under it. Good. That's half of it.","Tu es dessous. Bien. C'est déjà la moitié.","Du stehst drunter. Gut. Das ist die Hälfte.","你到下面了。很好。完成一半了。","真下まで来た。よし。半分できた。","Você está embaixo. Bom. Já é metade.","Sei lì sotto. Bene. Metà è fatta."],
    ["Ahí está. Ya sabes lo mismo que un conejo.","There you go. Now you know as much as a rabbit.","Et voilà. Tu en sais autant qu'un lapin.","Na also. Jetzt kannst du so viel wie ein Hase.","成了。你现在跟兔子一个水平。","できた。これでウサギと同じだ。","Aí está. Agora você sabe tanto quanto um coelho.","Ecco. Ora ne sai quanto un coniglio."],
    ["Podrías pedirlo por favor. No va a funcionar, pero podrías.","You could say please. It won't work, but you could.","Tu pourrais dire s'il te plaît. Ça ne marchera pas, mais tu pourrais.","Du könntest bitte sagen. Bringt nichts, aber du könntest.","你可以说声“请”。没用，但你可以说。","「お願い」と言ってみたら？無駄だけど。","Você podia pedir por favor. Não vai funcionar, mas podia.","Potresti dire per favore. Non funzionerà, ma potresti."],
    ["Yo no me muevo. Es mi trabajo. Es todo mi trabajo.","I don't move. It's my job. It's my whole job.","Je ne bouge pas. C'est mon travail. C'est tout mon travail.","Ich bewege mich nicht. Das ist mein Job. Mein ganzer Job.","我不动。这是我的工作。全部的工作。","俺は動かない。それが仕事だ。それだけが仕事だ。","Eu não me mexo. É o meu trabalho. É todo o meu trabalho.","Io non mi muovo. È il mio lavoro. È tutto il mio lavoro."],
    ["¿Eso fue un golpe o un saludo?","Was that a punch or a wave?","C'était un coup ou un bonjour ?","War das ein Schlag oder ein Gruß?","刚才那是出拳还是打招呼？","今のはパンチ？それとも挨拶？","Isso foi um golpe ou um aceno?","Era un colpo o un saluto?"],
    ["Mido dos metros y medio. Piénsalo.","I'm two and a half metres tall. Think about it.","Je mesure deux mètres et demi. Réfléchis.","Ich bin zweieinhalb Meter groß. Denk mal nach.","我身高两米五。你想想。","俺の身長は2メートル半だ。考えてみろ。","Tenho dois metros e meio. Pense nisso.","Sono alto due metri e mezzo. Pensaci."],
    ["Está bien, está bien. Ya entendí.","All right, all right. I get it.","C'est bon, c'est bon. J'ai compris.","Schon gut, schon gut. Hab's verstanden.","好了好了。我懂了。","わかった、わかった。もういい。","Tá bom, tá bom. Já entendi.","Va bene, va bene. Ho capito."],
    ["Yo que tú miraba al techo. Pero yo no soy tú, por suerte.","If I were you, I'd look up. Luckily, I'm not.","À ta place, je regarderais en l'air. Heureusement, je n'y suis pas.","An deiner Stelle würde ich nach oben schauen. Zum Glück bin ich nicht du.","我要是你，就抬头看看。幸好我不是你。","俺なら上を見るね。君じゃなくて良かった。","No seu lugar, eu olharia para o teto. Ainda bem que não sou você.","Al posto tuo guarderei in alto. Per fortuna non sono te."],
    ["Eso no lo traduzco. Hay menores.","I'm not translating that. There are children here.","Ça, je ne traduis pas. Il y a des enfants.","Das übersetze ich nicht. Hier sind Kinder.","这句我不翻译。有小朋友在。","今のは訳さない。子どももいるから。","Essa eu não traduzo. Tem criança aqui.","Questa non la traduco. Ci sono bambini."],
    ["Está arriba. Arriba. El otro arriba.","He's up. Up. The other up.","Il est en haut. En haut. L'autre haut.","Er ist oben. Oben. Das andere Oben.","他在上面。上面。另一个上面。","上だ。上。違うほうの上。","Ele está em cima. Em cima. O outro em cima.","È in alto. In alto. L'altro alto."],
    ["Lo bajaste. Él dice que se dejó.","You got him down. He says he let you.","Tu l'as fait descendre. Il dit qu'il t'a laissé faire.","Du hast ihn runtergeholt. Er sagt, er hat dich gelassen.","你把他打下来了。他说是让你的。","落とした。わざとだって言ってる。","Você derrubou ele. Ele diz que deixou.","L'hai tirato giù. Dice che ti ha lasciato fare."],
    ["Dice que ahí viene otra. Yo me taparía.","He says here comes another. I'd cover up.","Il dit qu'en voilà une autre. Moi, je me couvrirais.","Er sagt, da kommt noch einer. Ich würde mich schützen.","他说又要来一发。换我就挡一下。","もう一発行くって。俺なら身を守るね。","Ele diz que aí vem outra. Eu me protegeria.","Dice che ne arriva un'altra. Io mi coprirei."],
    ["Va a llover.","Looks like rain.","Il va pleuvoir.","Es gibt gleich Regen.","要下雨了。","ひと雨来るぞ。","Vai chover.","Sta per piovere."],
    ["Con la cara también se bloquea. Una vez.","You can block with your face too. Once.","On peut aussi bloquer avec la tête. Une fois.","Man kann auch mit dem Gesicht blocken. Einmal.","用脸也能挡。只能一次。","顔でも防げる。一回だけな。","Com a cara também dá para bloquear. Uma vez.","Si può parare anche con la faccia. Una volta."],
    ["Brillas. Te queda bien.","You're glowing. It suits you.","Tu brilles. Ça te va bien.","Du leuchtest. Steht dir.","你在发光。挺适合你。","光ってる。似合うよ。","Você está brilhando. Combina com você.","Brilli. Ti dona."],
    ["¿Y vas a saltar todo el día?","Going to jump all day?","Tu vas sauter toute la journée ?","Willst du den ganzen Tag hüpfen?","你打算跳一整天吗？","一日中跳んでるつもり？","Vai ficar pulando o dia todo?","Vuoi saltare tutto il giorno?"],
    ["Mira eso. Se acabó la batería.","Look at that. The battery ran out.","Regarde ça. Plus de batterie.","Sieh an. Akku leer.","瞧，没电了。","ほら。電池切れだ。","Olha só. Acabou a bateria.","Guarda un po'. Batteria scarica."],
    ["Zumbo se cansa en unas seis horas. Podemos esperar.","Zumbo gets tired in about six hours. We can wait.","Zumbo se fatigue au bout de six heures. On peut attendre.","Zumbo wird in etwa sechs Stunden müde. Wir können warten.","Zumbo 大概六小时后会累。我们可以等。","Zumboは6時間くらいで疲れる。待てるぞ。","O Zumbo cansa em umas seis horas. A gente espera.","Zumbo si stanca in circa sei ore. Possiamo aspettare."],
    ["Quiere que lo atrapes. Nadie lo atrapa. Yo dejé de intentarlo en la versión uno.","He wants you to catch him. Nobody catches him. I stopped trying in version one.","Il veut que tu l'attrapes. Personne ne l'attrape. J'ai arrêté d'essayer à la version un.","Er will, dass du ihn fängst. Keiner fängt ihn. Ich hab's in Version eins aufgegeben.","他要你抓住他。没人抓得到他。我从第一版起就放弃了。","捕まえてほしいって。誰にも無理だ。俺はバージョン1で諦めた。","Ele quer que você o pegue. Ninguém pega. Eu parei de tentar na versão um.","Vuole che lo prendi. Nessuno lo prende. Io ho smesso di provarci alla versione uno."],
    ["Así, tranquilo, de paseo.","That's it, nice and easy, a little stroll.","Voilà, tranquille, une petite promenade.","Genau, ganz gemütlich, ein Spaziergang.","就这样，慢悠悠地散步。","そうそう、のんびりお散歩だ。","Isso, na calma, passeando.","Così, con calma, una passeggiata."],
    ["Ya te dio dos vueltas. Está siendo amable.","He's lapped you twice. He's being nice.","Il t'a déjà pris deux tours. Et il est gentil.","Er hat dich schon zweimal überrundet. Er ist noch nett.","他已经领先你两圈了。还是手下留情的。","もう2周差だ。あれでも手加減してる。","Ele já te deu duas voltas. Está sendo gentil.","Ti ha già doppiato due volte. Ed è gentile."],
    ["Él no se fue por ahí.","He didn't go that way.","Il n'est pas parti par là.","Da ist er nicht lang.","他没往那边跑。","あいつはそっちに行ってない。","Ele não foi por aí.","Lui non è andato di lì."],
    ["Zumbo, otra moneda. Voy a quedarme sin nada.","Zumbo, another coin. I'll end up with nothing.","Zumbo, encore une pièce. Je vais finir sans rien.","Zumbo, noch eine Münze. Ich bin bald pleite.","Zumbo，又输你一枚硬币。我要破产了。","Zumbo、またコイン1枚か。すっからかんになる。","Zumbo, outra moeda. Vou ficar sem nada.","Zumbo, un'altra moneta. Resterò senza niente."],
    ["Tengo los brazos ocupados. Tú no.","My arms are busy. Yours aren't.","J'ai les bras occupés. Pas toi.","Meine Arme sind beschäftigt. Deine nicht.","我的胳膊忙着呢。你的可没有。","俺は両腕がふさがってる。君は違う。","Estou com os braços ocupados. Você não.","Io ho le braccia occupate. Tu no."],
    ["Ahora sí vine preparado.","This time I came prepared.","Cette fois, je suis prêt.","Diesmal bin ich vorbereitet.","这次我可是有备而来。","今度は準備してきた。","Agora sim vim preparado.","Stavolta sono preparato."],
    ["Sigue. Me haces cosquillas.","Keep going. It tickles.","Continue. Ça chatouille.","Mach weiter. Das kitzelt.","继续。好痒。","続けて。くすぐったい。","Continua. Faz cócegas.","Continua. Mi fai il solletico."],
    ["Un poco más a la izquierda. Ahí. Gracias.","A little to the left. There. Thanks.","Un peu plus à gauche. Là. Merci.","Etwas weiter links. Da. Danke.","再往左一点。对，就那儿。谢谢。","もう少し左。そこ。ありがとう。","Um pouco mais à esquerda. Aí. Obrigado.","Un po' più a sinistra. Lì. Grazie."],
    ["Oye. Oye. ¡Bájame!","Hey. Hey. Put me down!","Hé. Hé. Pose-moi !","Hey. Hey. Lass mich runter!","喂。喂。放我下来！","おい。おい。下ろせ！","Ei. Ei. Me põe no chão!","Ehi. Ehi. Mettimi giù!"],
    ["Te están brillando las manos. ¿Eso es normal?","Your hands are glowing. Is that normal?","Tes mains brillent. C'est normal ?","Deine Hände leuchten. Ist das normal?","你的手在发光。这正常吗？","手が光ってるぞ。それ普通？","Suas mãos estão brilhando. Isso é normal?","Ti brillano le mani. È normale?"],
    ["Desde aquí no nos alcanzas. Creo.","You can't reach us here. I think.","D'ici, tu ne peux pas nous toucher. Je crois.","Hier erreichst du uns nicht. Glaube ich.","你在那边打不到我们。大概吧。","ここまでは届かない。たぶん。","Daqui você não nos alcança. Acho.","Da lì non ci raggiungi. Credo."],
    ["Te vemos mover los bracitos. Muy tierno.","We can see you waving your little arms. Adorable.","On te voit agiter tes petits bras. Trop mignon.","Wir sehen dich mit den Ärmchen wedeln. Niedlich.","看到你挥着小胳膊了。真可爱。","小さな腕を振ってるのが見える。かわいい。","Estamos vendo você mexer os bracinhos. Que fofo.","Ti vediamo agitare le braccine. Che tenero."],
    ["Otra vez lejos. Qué casualidad.","Far away again. What a coincidence.","Encore loin. Quelle coïncidence.","Schon wieder weit weg. So ein Zufall.","又离远了。真巧。","また遠いね。偶然だなあ。","Longe de novo. Que coincidência.","Di nuovo lontani. Che coincidenza."],
    ["Ah. Creí mal.","Ah. I thought wrong.","Ah. Je croyais mal.","Ah. Falsch geglaubt.","啊。我想错了。","あ。違った。","Ah. Achei errado.","Ah. Credevo male."],
    ["Ya van ocho monedas. Zumbo, llama a los demás.","That's eight coins. Zumbo, call the others.","Ça fait huit pièces. Zumbo, appelle les autres.","Das macht acht Münzen. Zumbo, ruf die anderen.","已经八枚硬币了。Zumbo，叫其他人来。","これでコイン8枚だ。Zumbo、みんなを呼べ。","Já são oito moedas. Zumbo, chama os outros.","Siamo a otto monete. Zumbo, chiama gli altri."],
    ["Te están rodeando. Aquí también se camina para arriba. Qué lujo.","They're surrounding you. Here you can walk upwards too. Fancy.","Ils t'encerclent. Ici, on marche aussi vers le haut. Quel luxe.","Sie umzingeln dich. Hier kann man auch nach oben laufen. Luxus.","他们在包围你。这里还能往上走。真奢侈。","囲まれてるぞ。ここは上にも歩ける。贅沢だ。","Estão te cercando. Aqui também se anda para cima. Que luxo.","Ti stanno circondando. Qui si cammina anche verso l'alto. Che lusso."],
    ["Con nueve en pie, esto se vuelve Arena. Yo no puse las reglas.","With nine standing, this becomes Arena. I don't make the rules.","À neuf debout, ça devient l'Arène. Je ne fais pas les règles.","Mit neun auf den Beinen wird das hier Arena. Die Regeln sind nicht von mir.","还有九人站着，就变成竞技场。规则不是我定的。","9人立っていればアリーナになる。ルールを決めたのは俺じゃない。","Com nove de pé, isto vira Arena. Não fui eu que fiz as regras.","Con nove in piedi, diventa Arena. Le regole non le ho fatte io."],
    ["Aquí también se camina para arriba. Qué lujo.","Here you can walk upwards too. Fancy.","Ici, on marche aussi vers le haut. Quel luxe.","Hier kann man auch nach oben laufen. Luxus.","这里还能往上走。真奢侈。","ここは上にも歩ける。贅沢だ。","Aqui também se anda para cima. Que luxo.","Qui si cammina anche verso l'alto. Che lusso."],
    ["Se escapó. Ocho contra uno y se escapó.","Gone. Eight against one and gone.","Échappé. Huit contre un, et échappé.","Entwischt. Acht gegen einen und entwischt.","跑掉了。八个打一个，还是跑掉了。","逃げられた。8対1で逃げられた。","Escapou. Oito contra um e escapou.","Scappato. Otto contro uno e scappato."],
    ["Un buen empujón y se acaba la fila. Yo no dije nada.","One good shove and there's no more line. You didn't hear it from me.","Une bonne poussée et plus de file. Je n'ai rien dit.","Ein guter Schubs und die Schlange ist weg. Ich hab nichts gesagt.","用力一撞，队伍就没了。我什么都没说。","勢いよくぶつかれば列はなくなる。俺は何も言ってない。","Um bom empurrão e acaba a fila. Eu não disse nada.","Una bella spinta e la fila finisce. Io non ho detto niente."],
    ["Pónganse en fila. Así nadie tropieza.","Get in line. That way nobody trips.","Mettez-vous en file. Comme ça, personne ne trébuche.","Stellt euch in eine Reihe. Dann stolpert keiner.","排好队。这样谁都不会绊倒。","一列に並べ。そうすれば誰も転ばない。","Façam fila. Assim ninguém tropeça.","Mettetevi in fila. Così nessuno inciampa."],
    ["A ese ritmo cerramos mañana.","At this rate we'll close tomorrow.","À ce rythme, on ferme demain.","Bei dem Tempo schließen wir morgen.","照这速度，明天才能收工。","このペースだと閉門は明日だ。","Nesse ritmo fechamos amanhã.","Di questo passo chiudiamo domani."],
    ["Me retracto de lo de la fila.","I take back the line idea.","Je retire ce que j'ai dit sur la file.","Das mit der Reihe nehme ich zurück.","排队的事，当我没说。","列の件は取り消す。","Retiro o que disse sobre a fila.","Ritiro quello che ho detto sulla fila."],
    ["Caerse es gratis. Volver es lo difícil.","Falling is free. Coming back is the hard part.","Tomber, c'est gratuit. Revenir, c'est le plus dur.","Fallen ist gratis. Zurückkommen ist das Schwere.","掉下去免费。回来才难。","落ちるのはタダ。戻るのが難しい。","Cair é de graça. Voltar é que é difícil.","Cadere è gratis. Tornare è il difficile."],
    ["Con ocho o menos es Smash. Hay plataformas y hay abismo. Más abismo que plataformas.","With eight or fewer it's Smash. There are platforms and there's an abyss. More abyss than platforms.","À huit ou moins, c'est Smash. Il y a des plateformes et un abîme. Plus d'abîme que de plateformes.","Ab acht abwärts ist es Smash. Es gibt Plattformen und einen Abgrund. Mehr Abgrund als Plattformen.","八人以下就是 Smash。有平台，也有深渊。深渊比平台多。","8人以下ならSmashだ。足場と奈落がある。奈落のほうが多い。","Com oito ou menos é Smash. Tem plataformas e tem abismo. Mais abismo que plataformas.","Con otto o meno è Smash. Ci sono piattaforme e c'è l'abisso. Più abisso che piattaforme."],
    ["Volvió. Nadie vuelve. Zumbo, apunta otra.","Came back. Nobody comes back. Zumbo, put down another one.","De retour. Personne ne revient. Zumbo, notes-en une autre.","Zurück. Keiner kommt zurück. Zumbo, schreib noch eine auf.","回来了。从没人能回来。Zumbo，再记一笔。","戻ってきた。誰も戻らないのに。Zumbo、もう1枚つけとけ。","Voltou. Ninguém volta. Zumbo, anota mais uma.","È di nuovo qui. Nessuno torna. Zumbo, segnane un'altra."],
    ["¿Por qué tiembla la pantalla? Zumbo, ¿por qué tiembla la pantalla?","Why is the screen shaking? Zumbo, why is the screen shaking?","Pourquoi l'écran tremble ? Zumbo, pourquoi l'écran tremble ?","Warum wackelt der Bildschirm? Zumbo, warum wackelt der Bildschirm?","屏幕为什么在抖？Zumbo，屏幕为什么在抖？","なんで画面が揺れてる？Zumbo、なんで画面が揺れてる？","Por que a tela está tremendo? Zumbo, por que a tela está tremendo?","Perché trema lo schermo? Zumbo, perché trema lo schermo?"],
    ["Quedan dos. Eso es un Duelo. Zumbo y yo somos público.","Two left. That's a Duel. Zumbo and I are the audience.","Il en reste deux. C'est un Duel. Zumbo et moi, on est le public.","Noch zwei. Das ist ein Duell. Zumbo und ich sind Publikum.","只剩两人。这就是决斗。我和 Zumbo 是观众。","残り2人。これがデュエルだ。Zumboと俺は観客。","Restam dois. Isso é um Duelo. Zumbo e eu somos a plateia.","Ne restano due. È un Duello. Io e Zumbo siamo il pubblico."],
    ["Yo solo pregunté.","I was only asking.","Je demandais, c'est tout.","Ich hab ja nur gefragt.","我只是问问。","聞いただけなのに。","Eu só perguntei.","Chiedevo soltanto."],
    ["Dice que le debo doce monedas.","He says I owe him twelve coins.","Il dit que je lui dois douze pièces.","Er sagt, ich schulde ihm zwölf Münzen.","他说我欠他十二枚硬币。","コイン12枚返せってさ。","Ele diz que eu devo doze moedas a ele.","Dice che gli devo dodici monete."],
    ["No tengo doce monedas. Tengo una idea: si no entras, no cuenta.","I don't have twelve coins. I have an idea: if you don't get in, it doesn't count.","Je n'ai pas douze pièces. J'ai une idée : si tu n'entres pas, ça ne compte pas.","Ich habe keine zwölf Münzen. Ich habe eine Idee: Kommst du nicht rein, zählt es nicht.","我没有十二枚硬币。但我有个主意：你进不去，就不算数。","12枚も持ってない。いい考えがある。君が入らなければ無効だ。","Não tenho doze moedas. Tenho uma ideia: se você não entrar, não conta.","Non ho dodici monete. Ho un'idea: se non entri, non vale."],
    ["Llevo una hora en la fila. ¿Te ayudo?","I've been in line for an hour. Need a hand?","Ça fait une heure que je fais la queue. Je t'aide ?","Ich stehe seit einer Stunde an. Soll ich helfen?","我都排了一个小时了。要帮忙吗？","1時間も並んでる。手伝おうか？","Estou há uma hora na fila. Quer ajuda?","Sono in fila da un'ora. Ti aiuto?"],
    ["Eso no estaba en el guion. Zumbo, ¿estaba en el guion?","That wasn't in the script. Zumbo, was that in the script?","Ça, ce n'était pas dans le scénario. Zumbo, c'était dans le scénario ?","Das stand nicht im Drehbuch. Zumbo, stand das im Drehbuch?","剧本里没有这段。Zumbo，剧本里有吗？","台本にないぞ。Zumbo、台本にあった？","Isso não estava no roteiro. Zumbo, estava no roteiro?","Questo non era nel copione. Zumbo, era nel copione?"],
    ["Arriba. Ya casi entramos.","Get up. We're almost in.","Debout. On y est presque.","Steh auf. Wir sind fast drin.","起来。我们快进去了。","立て。もうすぐ入れる。","Levanta. Estamos quase lá.","In piedi. Siamo quasi dentro."],
    ["Pasen. Esto nunca pasó. Si nos ven adentro, no nos conocemos.","Go on in. This never happened. If you see us inside, we've never met.","Entrez. Il ne s'est rien passé. Si on se croise dedans, on ne se connaît pas.","Geht rein. Das hier ist nie passiert. Falls ihr uns drinnen seht: Wir kennen uns nicht.","进去吧。这事没发生过。在里面见到我们，就当不认识。","通れ。これはなかったことに。中で会っても他人のふりだ。","Entrem. Isto nunca aconteceu. Se nos virem lá dentro, não nos conhecemos.","Entrate. Non è mai successo. Se ci vedete dentro, non ci conosciamo."],
    ["Nos vemos adentro. Y la próxima, del otro lado.","See you inside. And next time, on the other side.","On se voit dedans. Et la prochaine fois, dans l'autre camp.","Wir sehen uns drinnen. Und nächstes Mal auf der anderen Seite.","里面见。下一次，我们就是对手了。","中で会おう。次は敵同士だ。","Nos vemos lá dentro. E da próxima, do outro lado.","Ci vediamo dentro. E la prossima volta, dall'altra parte."],
    ["No me mires así. Yo tampoco lo esperaba.","Don't look at me like that. I didn't expect it either.","Ne me regarde pas comme ça. Moi non plus, je ne m'y attendais pas.","Schau mich nicht so an. Ich hab's auch nicht erwartet.","别那样看我。我也没想到。","そんな目で見るな。俺も予想外だ。","Não me olhe assim. Eu também não esperava.","Non guardarmi così. Non me l'aspettavo neanch'io."],
    ["¡A él no! Bueno, un poquito.","Not him! Well, just a little.","Pas lui ! Bon, un petit peu.","Nicht ihn! Na gut, ein bisschen.","别打他！好吧，一点点。","そいつはだめだ！まあ、少しなら。","Nele não! Bom, só um pouquinho.","Lui no! Be', un pochino."],
    ["Claro. Tú ya sabes todo.","Sure. You already know everything.","Bien sûr. Tu sais déjà tout.","Klar. Du weißt ja schon alles.","当然。你什么都会了。","はいはい。もう何でも知ってるもんな。","Claro. Você já sabe tudo.","Certo. Tu sai già tutto."],
    ["Saltar esta sala","Skip this room","Passer cette salle","Diesen Raum überspringen","跳过这一关","この部屋をスキップ","Pular esta sala","Salta questa stanza"],
    ["Prólogo: la puerta","Prologue: the gate","Prologue : la porte","Prolog: das Tor","序章：大门","序章：門","Prólogo: o portão","Prologo: la porta"],
    ["Nadie entra sin examen.","Nobody gets in without a test.","Personne n'entre sans examen.","Ohne Prüfung kommt keiner rein.","不考试谁也别想进。","試験なしでは誰も通さない。","Ninguém entra sem exame.","Nessuno entra senza esame."],
    ["Practicar movimientos","Practise moves","Travailler les mouvements","Bewegungen üben","练习招式","技の練習","Praticar movimentos","Allena le mosse"],
    ["La puerta está abierta","The gate is open","La porte est ouverte","Das Tor ist offen","大门已开","門は開いた","O portão está aberto","La porta è aperta"],
    ["Kai te espera en la primera pelea.","Kai is waiting for you in the first fight.","Kai t'attend au premier combat.","Kai wartet im ersten Kampf auf dich.","Kai 在第一场战斗等你。","最初の戦いでKaiが待っている。","Kai espera você na primeira luta.","Kai ti aspetta nel primo scontro."],
    ["▶ Empezar el Camino","▶ Start the path","▶ Commencer la Voie","▶ Weg beginnen","▶ 踏上冠军之路","▶ 王者への道へ","▶ Começar o Caminho","▶ Inizia la Via"],
    ["👋 ¿Primera vez? Empieza aquí","👋 First time? Start here","👋 Première fois ? Commence ici","👋 Neu hier? Hier starten","👋 第一次玩？从这里开始","👋 初めて？ここから","👋 Primeira vez? Comece aqui","👋 Prima volta? Inizia qui"]
]);
for(const row of ARENA_COMIC_TEXT)ARENA_MOBILE_DICTIONARY.set(row[0],row);
// again: what Gorr says each time you return from a pause. Every other line belongs to its room.
const ARENA_COMIC_AGAIN='Volviste. Zumbo ya estaba repartiendo tus cosas.';
// move: what the last help shows. enter: how the room begins. act: every step, returns true when you did it. demo: Zumbo does it for
// you. end: what they do while they say goodbye to the room. Zumbo always speaks and insists first, and Gorr translates.
const ARENA_COMIC_ROOMS=Object.freeze([
    {move:'walk',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Zumbo pregunta si se colgó el juego.'],['zumbo','¡Zum, zum!'],['gorr','Dice que no. Que hay alguien ahí.'],['gorr',arenaComicWay()==='keys'||arenaComicWay()==='pad'?'Sí, te hablo a ti. Las manos. Hola.':'Sí, te hablo a ti. El dedo. Hola.'],['gorr','Tómate tu tiempo. A mí me pagan por hora.']],
        enter(c){c.x=c.me.x;if(arenaPlayProgress.trained)arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','¿Otra vez? ¿Tan bien lo hicimos?']);},
        act(c){
            if(c.swing)arenaComicFail(c,['El aire no te hizo nada.']);
            return c.walking&&Math.abs(c.me.x-c.x)>60;
        },
        demo(c,t){arenaComicGo(c.zumbo,Math.floor(t/50)%2?.64:.7);return t>200;},
        done:[['zumbo',ARENA_COMIC_ZUM],['gorr','¡Se mueve! Zumbo, me debes una moneda.'],['gorr','Bienvenido a la puerta del torneo. Nadie entra sin examen. Yo no lo inventé. Bueno, sí.']]},
    {move:'jump',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Él mide la mitad que tú y ya está arriba. Solo digo eso.']],
        enter(c){c.under=0;c.leapt=false;},
        act(c){
            const me=c.me,up=arenaComicUp(c.zumbo);
            if(!c.demo&&arenaComicTo(c.zumbo,'side',.7)&&arenaComicOnce(c,'stairs'))arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Había escaleras. Eran muy caras.']);
            if(me.onGround&&arenaComicUp(me))return true;
            if(!me.onGround&&c.jumped)c.leapt=true;
            if(me.onGround&&c.leapt){c.leapt=false;arenaComicFail(c,['Casi. Bueno, no. Pero qué bonito gesto.']);}
            c.under=up&&me.onGround&&Math.abs(me.x-c.zumbo.x)<70?c.under+1:0;
            if(c.under>70&&arenaComicOnce(c,'under'))arenaComicSay(c,['gorr','Estás debajo. Bien. Ya tienes la mitad.']);
            return false;
        },
        demo(c,t){
            if(t<26)c.zumbo.netCtl.keys.s=true;
            else if(t>60)return arenaComicTo(c.zumbo,'side',.7);
            return false;
        },
        end(c){arenaComicTo(c.zumbo,'side',.7);},
        done:[['zumbo',ARENA_COMIC_ZUM],['gorr','Ahí está. Ya sabes lo mismo que un conejo.']]},
    {move:'hit',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Podrías pedirlo por favor. No va a funcionar, pero podrías.']],
        enter(c){c.hits=0;c.side=c.me.x<WORLD_W*.5?1:-1;c.swungAt=0;arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Yo no me muevo. Es mi trabajo. Es todo mi trabajo.']);},
        act(c,now){
            const {me,gorr,zumbo}=c,gap=(gorr.x-me.x)*c.side;
            if(c.swing)c.swungAt=now;
            if(c.hurt){
                c.hits++;c.swungAt=0;
                if(c.hits===1)arenaComicSay(c,['gorr','¿Eso fue un golpe o un saludo?']);
            }else if(c.swungAt&&now-c.swungAt>30){c.swungAt=0;arenaComicFail(c,['El aire no te hizo nada.']);}
            if(gap<-25&&me.onGround){c.side=-c.side;if(arenaComicOnce(c,'over'))arenaComicSay(c,['gorr','Mido dos metros y medio. Piénsalo.']);}
            // He stays between you and Zumbo, a step away from you.
            if(!(gorr.knockbackTimer>0))arenaComicGo(gorr,Math.max(.2,Math.min(.8,(me.x+c.side*72)/WORLD_W)),gap>110||gap<50?8:46);
            if(!c.demo)arenaComicGo(zumbo,c.side>0?.83:.17);
            if(Math.abs(gorr.vx)<.4)gorr.facing=-c.side;
            return c.hits>=4;
        },
        demo(c,t){
            const near=arenaComicGo(c.zumbo,c.gorr.x/WORLD_W+c.side*.055);
            if(near){c.zumbo.facing=-c.side;if(t%40===0)arenaNetAct(c.zumbo,()=>performMeleeAttack(c.zumbo,'forward'));}
            return t>240;
        },
        end(c){arenaComicGo(c.gorr,c.side>0?.2:.8);},
        done:[['zumbo',ARENA_COMIC_ZUM],['gorr','Está bien, está bien. Ya entendí.']]},
    {move:'up',
        idle:()=>[['zumbo','¡Zum, zum, zum!'],['gorr','Yo que tú miraba al techo. Pero yo no soy tú, por suerte.']],
        enter(c){c.side=c.zumbo.x<WORLD_W*.5?-1:1;arenaComicSay(c,['zumbo','¡Zum, zum, zum!'],['gorr','Eso no lo traduzco. Hay menores.']);},
        act(c,now){
            const {me,zumbo}=c,at=me.x/WORLD_W;arenaComicAside(c);
            if(c.hurtZ&&String(me.lastAttackAim).startsWith('up'))return true;
            if(c.swing&&!String(me.lastAttackAim).startsWith('up'))arenaComicFail(c,['Está arriba. Arriba. El otro arriba.']);
            if(at<.42)c.side=-1;else if(at>.58)c.side=1;
            if(c.demo)return false;
            const high=me.onGround?arenaComicUp(me):c.high;c.high=high;
            // Always one step over your head, with little hops.
            if(high?arenaComicTo(zumbo,'top',Math.max(.37,Math.min(.65,at))):arenaComicTo(zumbo,'side',c.side<0?Math.max(.18,Math.min(.38,at)):Math.max(.62,Math.min(.82,at))))
                if(zumbo.onGround&&now%90===0)zumbo.netCtl.keys.jumpPressed=true;
            return false;
        },
        demo(c,t){
            const z=c.zumbo;z.side='me';const near=arenaComicTo(z,'floor',c.me.x/WORLD_W+(c.me.x<WORLD_W*.5?.08:-.08),14);
            if(near&&t%45===0)arenaNetAct(z,()=>performMeleeAttack(z,'up'));return t>300;
        },
        done:[['zumbo','¡Zum…!'],['gorr','Lo bajaste. Él dice que se dejó.']]},
    {move:'guard',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Dice que ahí viene otra. Yo me taparía.']],
        enter(c){c.blocks=0;c.side=c.me.x<WORLD_W*.5?1:-1;c.casting=false;c.strike=0;c.restAt=arenaSimulationTick+200;c.airborne=false;c.me.facing=c.side;arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Va a llover.']);},
        act(c,now){
            const {me,zumbo}=c;arenaComicAside(c);
            if(c.casting&&!zumbo.castingSkill){c.casting=false;c.strike=now;c.airborne=false;}
            if(c.strike){
                if(!me.onGround)c.airborne=true;
                if(me.guarding&&me.guardFlash>0){c.strike=0;c.blocks++;me.guardMeter=100;}
                else if(c.mine){c.strike=0;arenaComicFail(c,['Con la cara también se bloquea. Una vez.','Brillas. Te queda bien.']);}
                else if(now-c.strike>40){c.strike=0;if(c.airborne)arenaComicFail(c,['¿Y vas a saltar todo el día?']);}
            }
            if(c.blocks>=3)return true;
            if(c.demo)return false;
            if((zumbo.x-me.x)*c.side<110&&!zumbo.castingSkill)c.side=me.x<WORLD_W*.5?1:-1;
            const there=zumbo.castingSkill||arenaComicTo(zumbo,'floor',Math.max(.16,Math.min(.84,(me.x+c.side*210)/WORLD_W)),20);
            if(there&&!zumbo.castingSkill&&!c.strike&&now>c.restAt){
                zumbo.facing=-c.side;c.restAt=now+150;
                c.casting=arenaComicSpark(zumbo,zumbo.y-me.y>50?'upForward':'forward');
            }
            return false;
        },
        demo(c,t){c.zumbo.facing=-c.side;c.zumbo.netCtl.guard=t<170;return t>=170;},
        done:[['zumbo','¡Zum…!'],['gorr','Mira eso. Se acabó la batería.']]},
    {move:'dash',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Zumbo se cansa en unas seis horas. Podemos esperar.']],
        enter(c){c.side=c.zumbo.x>=c.me.x?1:-1;c.laps=0;c.stroll=0;arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Quiere que lo atrapes. Nadie lo atrapa. Yo dejé de intentarlo en la versión uno.']);},
        act(c,now){
            const {me,zumbo}=c,dx=zumbo.x-me.x,near=Math.abs(dx);arenaComicAside(c);
            if(me.dodgeTimer>0&&near<100&&Math.abs(zumbo.y-me.y)<100)return true;
            c.stroll=c.walking&&Math.sign(me.vx)===Math.sign(dx)?c.stroll+1:c.stroll;
            if(c.stroll>170){c.stroll=0;arenaComicFail(c,['Así, tranquilo, de paseo.']);}
            if(c.demo)return false;
            const k=zumbo.netCtl.keys,away=dx>=0?1:-1,wall=c.side>0?zumbo.x>WORLD_W*.8:zumbo.x<WORLD_W*.2;
            // A little faster than you, and over your head when there is no more floor.
            if(now-c.since<2400)zumbo.likeBoostTimer=3;
            arenaComicDrop(zumbo);
            if(wall&&near<130){c.side=-c.side;c.laps++;if(c.laps===3)arenaComicSay(c,['gorr','Ya te dio dos vueltas. Está siendo amable.']);}
            const over=c.side!==away;
            if(over||near<190&&!wall){k.a=c.side<0;k.d=c.side>0;if(over&&near<95&&(zumbo.onGround||zumbo.vy>-.5&&zumbo.jumpsLeft>0))k.jumpPressed=true;}
            return false;
        },
        demo(c,t){if(t%50===1)arenaStartDodge(c.zumbo,c.zumbo.x<WORLD_W*.5?1:-1,0);return t>160;},
        fell:'Él no se fue por ahí.',
        done:[['zumbo','¡Zum!'],['gorr','Zumbo, otra moneda. Voy a quedarme sin nada.']]},
    {move:'grab',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Tengo los brazos ocupados. Tú no.']],
        enter(c){c.set=false;c.side=c.me.x<WORLD_W*.5?1:-1;c.gorr.liftable=true;arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Ahora sí vine preparado.']);},
        act(c){
            const {me,gorr,zumbo}=c;
            if(me.grabHold>0&&me.grabTarget===gorr.id)return true;
            const pushed=gorr.x<WORLD_W*.2||gorr.x>WORLD_W*.8||Math.abs(gorr.x-me.x)>330;
            if(c.set&&pushed){c.set=false;c.side=me.x<WORLD_W*.5?1:-1;}
            if(!c.set)c.set=arenaComicTo(gorr,'floor',Math.max(.24,Math.min(.76,(me.x+c.side*110)/WORLD_W)),14);
            gorr.netCtl.guard=c.set;gorr.guardMeter=100;
            if(c.set&&!(gorr.heldTimer>0)){gorr.vx*=.3;const from=c.demo?zumbo:me;gorr.facing=from.x<gorr.x?-1:1;}
            if(gorr.guardFlash>=5&&c.swinging&&!c.tickled){c.tickled=true;arenaComicFail(c,['Sigue. Me haces cosquillas.','Un poco más a la izquierda. Ahí. Gracias.']);}
            if(!c.swinging)c.tickled=false;
            if(!c.demo)arenaComicTo(zumbo,'floor',gorr.x<WORLD_W*.5?.84:.16);
            return false;
        },
        demo(c,t){
            const {me,gorr,zumbo}=c,side=me.x<gorr.x?1:-1;zumbo.side='me';
            if(!(zumbo.grabHold>0)&&!(zumbo.grabWindup>0)&&arenaComicTo(zumbo,'floor',(gorr.x+side*40)/WORLD_W,7)&&!(zumbo.grabCooldown>0)){zumbo.facing=-side;arenaNetAct(zumbo,arenaProtaGrab);}
            return t>420||t>60&&gorr.knockbackTimer>0;
        },
        end(c){c.gorr.netCtl.guard=false;},
        done:[['zumbo',ARENA_COMIC_ZUM],['gorr','Oye. Oye. ¡Bájame!']]},
    {move:'special',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Te están brillando las manos. ¿Eso es normal?']],
        enter(c){c.side=c.me.x<WORLD_W*.5?1:-1;c.cast=0;arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Desde aquí no nos alcanzas. Creo.']);},
        act(c,now){
            const {me,gorr,zumbo}=c;
            if(me.castingSkill)c.cast=now;else if(!c.cast){me.energy=60;me.ultraHold=0;me.aiSpecialCooldown=0;}
            // They come closer to look at the light: no class is left short.
            if(c.cast){
                arenaComicTo(gorr,'floor',(me.x+me.facing*85)/WORLD_W);arenaComicTo(zumbo,'floor',(me.x+me.facing*125)/WORLD_W);
                return !me.castingSkill&&(c.hurt||c.hurtZ||now-c.cast>90);
            }
            if(c.swing)arenaComicFail(c,['Te vemos mover los bracitos. Muy tierno.']);
            gorr.likeBoostTimer=zumbo.likeBoostTimer=3;
            if((gorr.x-me.x)*c.side<230&&(gorr.x-me.x)*c.side>-60&&(c.side>0?gorr.x>WORLD_W*.78:gorr.x<WORLD_W*.22)){c.side=-c.side;arenaComicFail(c,['Otra vez lejos. Qué casualidad.']);}
            for(const [f,share] of [[gorr,.34],[zumbo,.27]]){
                if(c.demo&&f===zumbo)continue;
                if(arenaComicTo(f,'floor',.5+c.side*share)&&!(f.knockbackTimer>0))f.facing=-c.side;
            }
            return false;
        },
        demo(c,t){
            const z=c.zumbo;z.side='me';if(t===20){z.facing=-c.side;arenaComicSpark(z,'forward');}
            return t>150;
        },
        done:[['zumbo','¡Zum…!'],['gorr','Ah. Creí mal.'],['gorr','Ya van ocho monedas. Zumbo, llama a los demás.']]},
    // ----- The line: eight who were waiting to get in. The stage changes with how many are left, as in any fight. -----
    {move:'roam',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Te están rodeando. Aquí también se camina para arriba. Qué lujo.']],
        enter(c){arenaComicCrowd(c,8);arenaComicStage(c,'iso',[c.gorr,c.zumbo,...c.crowd]);arenaComicSeat(c);c.home=null;c.vert=0;arenaComicSay(c,['zumbo','¡ZUUUM!'],['gorr','Con nueve en pie, esto se vuelve Arena. Yo no puse las reglas.']);},
        act(c){
            const me=c.me,k=arenaHumanCtl(me)?.keys||{};c.home||={x:me.x,y:me.y};
            if(c.walking&&(k.w||k.s))c.vert++;
            const out=Math.hypot((me.x-c.home.x)/ARENA_COMIC_RING[0],(me.y-c.home.y)/ARENA_COMIC_RING[1])>1.4;
            if(out&&c.vert>12)return true;
            // Only sideways: they close in around you again.
            if(out){c.home={x:me.x,y:me.y};c.vert=0;arenaComicFail(c,['Aquí también se camina para arriba. Qué lujo.']);}
            c.crowd.forEach((f,i)=>{const at=(i+.5)*Math.PI/4;if(arenaComicWalk(f,c.home.x+Math.cos(at)*ARENA_COMIC_RING[0],c.home.y+Math.sin(at)*ARENA_COMIC_RING[1]))f.facing=me.x<f.x?-1:1;});
            return false;
        },
        demo(c,t){const k=c.zumbo.netCtl.keys,way=Math.floor(t/34)%2;k.s=!way;k.w=!!way;return t>200;},
        done:[['zumbo',ARENA_COMIC_ZUM],['gorr','Se escapó. Ocho contra uno y se escapó.']]},
    {move:'dash',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Un buen empujón y se acaba la fila. Yo no dije nada.']],
        enter(c){arenaComicCrowd(c,8);arenaComicStage(c,'iso',[c.gorr,c.zumbo,...c.crowd]);arenaComicSeat(c);c.row=null;c.domino=0;c.me.dashHits=[];arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Pónganse en fila. Así nadie tropieza.']);},
        act(c,now){
            const me=c.me;
            if(c.domino){
                c.crowd.forEach((f,i)=>{if(now-c.domino===i*5)Object.assign(f,{vx:c.row.side*8,vy:(i%2?-1:1)*1.5,vz:4,knockbackTimer:36});});
                return now-c.domino>75;
            }
            if(me.dashTimer>0&&c.crowd.some(f=>me.dashHits?.includes(f.id))){c.domino=now;playSound('clash');screenShake=Math.max(screenShake,10);return false;}
            if(c.hurtC&&c.swinging)arenaComicFail(c,['A ese ritmo cerramos mañana.']);
            // The line starts a few steps from you, towards the side with more floor.
            if(!c.row||!c.walking&&!(me.dashTimer>0)&&Math.hypot(me.x-c.row.x,me.y-c.row.y)>30)c.row={x:me.x,y:me.y,side:me.x<ISOMETRIC_ARENA.centerX?1:-1};
            c.crowd.forEach((f,i)=>{if(arenaComicWalk(f,c.row.x+c.row.side*(85+i*36),c.row.y))f.facing=-c.row.side;});
            return false;
        },
        demo(c,t){if(t%70===1)arenaStartDash(c.zumbo,t%140===1?-1:1,0);return t>220;},
        end(c){if(!c.domino)return;c.domino=0;arenaComicLeave(c,c.crowd.pop());},
        done:[['zumbo','¡Zum…!'],['gorr','Me retracto de lo de la fila.']]},
    {move:'back',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM],['gorr','Caerse es gratis. Volver es lo difícil.']],
        enter(c){
            const {me,gorr,zumbo}=c;arenaComicCrowd(c,7);arenaComicStage(c,'smash',[gorr,zumbo,...c.crowd]);c.step='show';c.stepAt=arenaSimulationTick+230;c.hung=0;
            const put=(f,x,level)=>Object.assign(f,{x:WORLD_W*x,y:WORLD_H*ARENA_COMIC_LEVEL[level]-f.radius-2,vx:0,vy:0});
            put(me,.6,'floor');put(gorr,.3,'floor');put(zumbo,.72,'floor');c.crowd.forEach((f,i)=>put(f,i<4?.4+i*.065:.19+(i-4)*.07,i<4?'top':'side'));
            arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Con ocho o menos es Smash. Hay plataformas y hay abismo. Más abismo que plataformas.']);
        },
        act(c,now){
            const {me,zumbo}=c,k=zumbo.netCtl.keys,inside=me.x>STAGE_LEFT&&me.x<STAGE_RIGHT;
            if(now<c.stepAt)return false;
            if(c.step==='show'){
                // He goes over the edge, hangs there and comes back up: that is the whole lesson.
                if(zumbo.ledgeHang){c.hung++;if(c.hung>70)k.a=true;}
                else if(zumbo.ledgeClimb>0)c.hung=999;
                else if(c.hung&&zumbo.onGround||now-c.stepAt>700){c.step='push';c.stepAt=now+40;}
                else if(!c.hung)k.d=zumbo.x<STAGE_RIGHT+10;
                return false;
            }
            if(c.step==='push'){
                const dir=me.x>WORLD_W*.5?1:-1;
                if(!me.onGround||me.castingSkill||!arenaComicQuiet(c,now))return false;
                if(arenaComicTo(zumbo,'floor',(me.x-dir*40)/WORLD_W,12)||Math.abs(zumbo.x-me.x)<52){
                    zumbo.facing=dir;arenaNetAct(zumbo,()=>performMeleeAttack(zumbo,'forward'));playSound('hit');
                    arenaStopGuard(me);Object.assign(me,{vy:-6,onGround:false,facing:-dir,ledgeGrabs:0,ledgeCooldown:0});c.step='fly';c.dir=dir;c.stepAt=now;
                }
                return false;
            }
            const edge=c.dir>0?STAGE_RIGHT:STAGE_LEFT,left=(edge-me.x)*c.dir;
            if(c.step==='fly'){
                // A soft blow that always ends just over the edge.
                if(left<-16||now-c.stepAt>160){Object.assign(me,{knockbackTimer:0,vx:c.dir*.3,vy:1});c.step='out';c.stepAt=now+1;return false;}
                me.knockbackTimer=8;me.vx=c.dir*Math.max(4,Math.min(10,left/12));if(me.y>WORLD_H*.79-60)me.vy=Math.min(me.vy,-2);
                return false;
            }
            if(me.ledgeHang)me.ledgeTimer=Math.min(me.ledgeTimer,60); // you hang there until you decide
            return me.onGround&&inside&&now-c.stepAt>10;
        },
        fell:'Caerse es gratis. Volver es lo difícil.',
        again(c){c.step='push';c.stepAt=arenaSimulationTick+260;},
        demo(c){if(c.step==='push'&&!c.hung)return true;if(!c.me.ledgeHang&&c.step==='push'){c.step='show';c.hung=0;}return true;},
        done:[['zumbo',ARENA_COMIC_ZUM],['gorr','Volvió. Nadie vuelve. Zumbo, apunta otra.']]},
    {move:'special',
        idle:()=>[['zumbo','¡Zum, zum!'],['gorr','¿Por qué tiembla la pantalla? Zumbo, ¿por qué tiembla la pantalla?']],
        enter(c){
            arenaComicCrowd(c,1);c.cast=0;arenaComicStage(c,'1v1',[c.crowd[0]]);
            // The two of them are the audience: only their voices are left, one at each side.
            Object.assign(c.gorr,{x:WORLD_W*2,y:WORLD_H*.42});Object.assign(c.zumbo,{x:-WORLD_W,y:WORLD_H*.42});
            arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Quedan dos. Eso es un Duelo. Zumbo y yo somos público.']);
        },
        act(c,now){
            const me=c.me,lobo=c.crowd[0];
            if(arenaIsUltraCast(me))c.cast=now;
            if(c.cast)return !me.castingSkill&&now-c.cast>70;
            if(!me.castingSkill){me.energy=100;me.aiSpecialCooldown=0;}
            if(now%150<24)screenShake=Math.max(screenShake,3);
            arenaComicTo(lobo,'floor',Math.max(.16,Math.min(.84,(me.x+(lobo.x<me.x?-1:1)*150)/WORLD_W)),30);if(!(lobo.knockbackTimer>0))lobo.facing=lobo.x<me.x?1:-1;
            return false;
        },
        demo:()=>true,
        done:[['zumbo','¡Zum…!'],['gorr','Yo solo pregunté.']]},
    // ----- The bill. -----
    {move:'',
        idle:()=>[['zumbo',ARENA_COMIC_ZUM]],
        enter(c){
            c.fight=0;c.ultra=false;c.kai=null;c.crowd=[];arenaComicStage(c,'smash',[c.gorr,c.zumbo]);c.me.hp=c.me.maxHp;c.me.energy=30;
            const way=c.me.x<WORLD_W*.5?1:-1;[[c.gorr,.2],[c.zumbo,.3]].forEach(([f,d])=>{ArenaCore.resetLife(f,{energy:0});Object.assign(f,{x:WORLD_W*(.5+way*d),y:WORLD_H*.79-f.radius-2,vx:0,vy:0,facing:-way});});
            arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Dice que le debo doce monedas.'],['zumbo','¡Zum, zum!'],['gorr','No tengo doce monedas. Tengo una idea: si no entras, no cuenta.']);
        },
        act(c,now){
            const {me,gorr,zumbo}=c;
            if(!c.fight){
                if(arenaComicQuiet(c,now)||c.hurt||c.hurtZ){
                    c.fight=now;c.talk.length=0;
                    for(const [f,life] of [[gorr,1.2],[zumbo,.8]]){f.netCtl=null;f.maxHp=Math.round(me.maxHp*life);f.hp=f.maxHp;}
                    if(!autoAttackEnabled)toggleAutoAttackLive();
                }
                return false;
            }
            if(!c.kai&&now-c.fight>420){
                // Kai was behind you in the line: he comes in from above, at your side.
                const kai=c.kai=arenaPathFighter({id:'kai'},'me',{lives:1,allyHp:1.3});ArenaCore.resetLife(kai,{energy:45});
                fighters.push(kai);totalParticipants=fighters.length;arenaPlaceReturning(kai);arenaPathPuff(kai);playSound('powerup');evaluateArenaMode(true);refreshArenaRosterUI();
                arenaComicSay(c,['kai','Llevo una hora en la fila. ¿Te ayudo?'],['gorr','Eso no estaba en el guion. Zumbo, ¿estaba en el guion?'],['zumbo',ARENA_COMIC_ZUM]);
            }
            if(!c.ultra&&now-c.fight>1100&&!me.eliminated){c.ultra=true;me.energy=100;me.ultraHold=arenaUltraNeeds();}
            return !!(gorr.idle&&zumbo.idle);
        },
        demo:()=>true,
        fell:'Arriba. Ya casi entramos.',
        done:[['zumbo','¡Zum…!'],['gorr','Pasen. Esto nunca pasó. Si nos ven adentro, no nos conocemos.'],['kai','Nos vemos adentro. Y la próxima, del otro lado.']]}
]);
let arenaComic=null;
const arenaComicOn=()=>arenaPlaySession.kind==='comic';
const arenaComicFighter=(id,size=0)=>Object.assign(arenaPathFighter({id,size},'x',{lives:1,boss:3}),{netCtl:arenaNewNetCtl()});
function arenaComicCast(){
    const me=fighters.find(f=>f.isStreamer);if(!me)return;
    const gorr=arenaComicFighter('gorr',1.6),zumbo=arenaComicFighter('zumbo');
    if(!document.getElementById('arenaComicStyle')){const style=document.createElement('style');style.id='arenaComicStyle';style.textContent=ARENA_COMIC_CSS;document.head.append(style);}
    document.documentElement.classList.add('arena-comic');
    me.side='me';fighters=[me,gorr,zumbo];arenaFixed.play='smash';totalParticipants=3;
    arenaComic={me,gorr,zumbo,room:-1,since:0,idleAt:0,fails:0,failed:0,failAt:0,demo:0,shown:false,said:new Set(),talk:[],freeAt:0,closing:false,back:false,was:new Map(),skipped:false,praised:false,crowd:[],kai:null};arenaComicSkipButton();
}
function arenaComicOff(){if(!arenaComic)return;arenaComic=null;arenaComicHint('');document.documentElement.classList.remove('arena-comic');}
function arenaPlayStartComic(){
    if(arenaPlayShared())return false;
    arenaPlayBorrowRules({lives:9,bots:false});
    if(!arenaPlayLaunch({kind:'comic'},4)||!arenaComic)return false;
    const {me,gorr,zumbo}=arenaComic;
    for(const [f,x,facing] of [[me,.4,1],[gorr,.56,-1],[zumbo,.64,-1]]){ArenaCore.resetLife(f,{energy:0});Object.assign(f,{x:WORLD_W*x,y:WORLD_H*.79-f.radius,vx:0,vy:0,onGround:true,facing,immunityTimer:0});}
    arenaComicEnter(0);return true;
}
// ----- What they say: one line at a time, over whoever says it. -----
function arenaComicSay(c,...lines){c.talk.push(...lines);}
function arenaComicTalk(c,now){
    if(!c.talk.length||now<c.freeAt)return;
    const [who,text]=c.talk.shift(),line=arenaMobileText(text);if(!c[who])return;
    arenaDrawSpeechBubble(c[who],line);c.freeAt=now+Math.min(330,80+line.length*3.2);
}
const arenaComicQuiet=(c,now)=>!c.talk.length&&now>=c.freeAt;
// A mistake counts always and is only joked about when nobody is talking; the jokes of a room take turns.
function arenaComicFail(c,lines){
    c.fails++;const now=arenaSimulationTick;
    if(arenaComicQuiet(c,now)&&now>c.failAt){arenaComicSay(c,['gorr',lines[c.failed++%lines.length]]);c.failAt=now+420;}
}
// ----- Who is there and on which stage. -----
function arenaComicCrowd(c,count){
    while(c.crowd.length<count){const f=Object.assign(arenaPathFighter({id:ARENA_COMIC_LINE[c.crowd.length],size:0},'x',{lives:1}),{netCtl:arenaNewNetCtl()});ArenaCore.resetLife(f,{energy:0});c.crowd.push(f);}
    for(const f of c.crowd.splice(count))arenaPathPuff(f);
}
function arenaComicStage(c,mode,others){
    c.gorr.idle=c.zumbo.idle=c.crowd.length>0; // with the line in the fight, the two of them only watch
    const fresh=others.filter(f=>!fighters.includes(f));
    fighters=[c.me,...others];totalParticipants=fighters.length;arenaFixed.play=mode;
    for(const f of fighters)Object.assign(f,{vx:0,vy:0,z:0,vz:0,fallDrop:0,knockbackTimer:0,ledgeHang:0,ledgeClimb:0,guarding:false});
    if(activeMode===mode)for(const f of fresh)arenaPlaceReturning(f);
    evaluateArenaMode(true);refreshArenaRosterUI();for(const f of fresh)arenaPathPuff(f);
}
// In the arena the two of them watch from the back, out of the fight; you start in the middle.
function arenaComicSeat(c){
    const {centerX,centerY}=ISOMETRIC_ARENA;
    for(const [f,x] of [[c.gorr,-205],[c.zumbo,190]])Object.assign(f,{x:centerX+x,y:centerY-f.radius*.4,facing:x<0?1:-1});
    if(c.room===8){Object.assign(c.me,{x:centerX,y:centerY+10});c.crowd.forEach((f,i)=>{const at=(i+.5)*Math.PI/4;Object.assign(f,{x:centerX+Math.cos(at)*300,y:centerY+Math.sin(at)*110});});}
}
function arenaComicLeave(c,f){if(!f)return;arenaPathPuff(f);fighters=fighters.filter(o=>o!==f);evaluateArenaMode(true);refreshArenaRosterUI();}
// ----- How they move: with buttons of their own. -----
// The floor of the arena goes in every direction.
function arenaComicWalk(f,x,y,near=9){
    const k=f.netCtl.keys,dx=x-f.x,dy=y-f.y;
    k.a=dx<-near;k.d=dx>near;k.w=dy<-near;k.s=dy>near;return !(k.a||k.d||k.w||k.s);
}
function arenaComicGo(f,share,near=8){
    const k=f.netCtl.keys,dx=share*WORLD_W-f.x,far=Math.abs(dx)>near;
    k.a=far&&dx<0;k.d=far&&dx>0;return !far;
}
const arenaComicUp=f=>!!f.onGround&&f.y+f.radius<WORLD_H*.79-30;
const ARENA_COMIC_LEVEL=Object.freeze({floor:.79,side:.63,top:.44});
// Down through the platform under the feet: held until it is well above.
function arenaComicDrop(f){
    const feet=f.y+f.radius;
    if(f.vy>=0&&[ARENA_COMIC_LEVEL.side,ARENA_COMIC_LEVEL.top].some(level=>Math.abs(feet-WORLD_H*level)<14))f.netCtl.keys.s=true;
}
// Nobody pushes you out of the way: they jump over you.
function arenaComicOver(c,f){
    const k=f.netCtl.keys,dx=c.me.x-f.x,way=(k.d?1:0)-(k.a?1:0);
    if(way&&dx*way>0&&Math.abs(dx)<f.radius+70&&Math.abs(c.me.y-f.y)<60&&(f.onGround||f.vy>-.5&&f.jumpsLeft>0))k.jumpPressed=true;
}
// To a place of the stage that everybody has: the floor, a side platform or the one at the top, with the two jumps of anybody.
function arenaComicTo(f,level,share,near=8){
    const feet=f.y+f.radius,goal=WORLD_H*ARENA_COMIC_LEVEL[level],k=f.netCtl.keys;
    if(f.onGround&&Math.abs(feet-goal)<14)return arenaComicGo(f,share,near);
    if(level==='floor'){arenaComicGo(f,share,near);arenaComicDrop(f);return false;}
    // The top one is reached from the inner edge of a side one.
    if(level==='top'&&feet>WORLD_H*ARENA_COMIC_LEVEL.side+14){arenaComicTo(f,'side',f.x<WORLD_W*.5?.375:.625);return false;}
    if(feet<goal-14&&f.vy>=0){arenaComicGo(f,share,near);arenaComicDrop(f);return false;}
    // A side one, from whichever part of it is nearer.
    const step=level==='top'?f.x<WORLD_W*.5?.38:.62:share<.5?Math.max(.18,Math.min(.38,f.x/WORLD_W)):Math.max(.62,Math.min(.82,f.x/WORLD_W));
    if(arenaComicGo(f,step,near)&&(f.onGround||f.vy>-.5&&f.jumpsLeft>0&&feet>goal))k.jumpPressed=true;
    return false;
}
// His power, with almost no force.
function arenaComicSpark(f,aim){
    f.energy=33;f.aiSpecialCooldown=0;if(!queueFighterSkillWindup(f,CLASS_COMMANDS[f.archetypeKey].powers[0],'operator',aim))return false;
    f.castingSkill.powerFactor=.25;return true;
}
const arenaComicOnce=(c,key)=>!c.said.has(key)&&!!c.said.add(key);
// Gorr watches from the edge that is further from you.
function arenaComicAside(c){const at=c.me.x/WORLD_W;if(at<.35)c.seat=.82;else if(at>.65)c.seat=.18;arenaComicTo(c.gorr,'floor',c.seat||=.82);}
function arenaComicEnter(index){
    const c=arenaComic,{gorr,zumbo}=c,room=ARENA_COMIC_ROOMS[index];arenaComicHint('');
    if(!room){arenaPlaySession.done=true;if(!c.skipped)arenaPlayTrained();arenaComicOff();document.getElementById('arenaGameExit').click();arenaPlayShowGate(true);return;}
    Object.assign(c,{room:index,since:arenaSimulationTick,idleAt:arenaSimulationTick,fails:0,failed:0,failAt:0,demo:0,shown:false,closing:false});c.said.clear();
    gorr.netCtl.guard=zumbo.netCtl.guard=false;gorr.liftable=false;zumbo.side='x';gorr.idle=zumbo.idle=false;room.enter(c);
}
function arenaComicTick(){
    const c=arenaComic,now=arenaSimulationTick;if(!c||gameState!=='COMBAT')return;
    const {me,gorr,zumbo}=c,room=ARENA_COMIC_ROOMS[c.room],k=arenaHumanCtl(me)?.keys||{};if(!room)return;
    const hit=f=>f.hp<(c.was.get(f)??0)-.01;
    c.hurt=hit(gorr)&&gorr.lastAttacker===me;c.hurtZ=hit(zumbo)&&zumbo.lastAttacker===me;c.mine=hit(me);c.hurtC=c.crowd.some(f=>hit(f)&&f.lastAttacker===me);
    for(const f of fighters){f.joinsUsed=1;f.permanentlyOut=false;if(f.hp<f.maxHp*.6&&!c.fight)f.hp=f.maxHp;c.was.set(f,f.hp);}
    for(const f of [gorr,zumbo,...c.crowd])if(f.netCtl)Object.assign(f.netCtl.keys,{a:false,d:false,s:false,w:false});
    if(activeMode==='iso')arenaResetEvents(); // the floor does nothing on its own here
    c.swing=me.attackAnimTimer>0&&!c.swinging;c.swinging=me.attackAnimTimer>0;
    c.jumped=activeMode!=='iso'&&!me.onGround&&me.vy<0&&!(me.knockbackTimer>0);c.walking=!!(k.a||k.d||activeMode==='iso'&&(k.w||k.s))&&!(me.knockbackTimer>0);
    if(k.a||k.d||k.w||k.s||c.jumped||c.swinging||me.castingSkill||me.guarding||me.dodgeTimer>0||me.dashTimer>0||me.ledgeClimb>0)c.idleAt=now;
    if(c.back&&!c.closing)arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr',ARENA_COMIC_AGAIN]);
    c.back=false;
    if(c.closing){
        room.end?.(c);
        arenaComicTalk(c,now);
        if(arenaComicQuiet(c,now))arenaComicEnter(c.room+1);
        return;
    }
    if(room.act(c,now)){
        c.closing=true;c.talk.length=0;c.freeAt=Math.min(c.freeAt,now+20);arenaComicHint('');playSound('hype');
        arenaComicSay(c,...room.done);
        if(c.room>2&&room.move&&!c.praised&&!c.failed&&!c.shown){c.praised=true;arenaComicSay(c,['gorr','No me mires así. Yo tampoco lo esperaba.']);}
        return;
    }
    if(c.hurtZ&&!c.poked&&c.room<8&&room.move!=='up'){c.poked=true;arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','¡A él no! Bueno, un poquito.']);}
    // The three helps: a joke with a clue, Zumbo doing it in front of you and, at last, the gesture or the key.
    const still=now-c.idleAt,stuck=now-c.since;
    if(still>ARENA_COMIC.idle&&!c.said.has('idle')&&arenaComicQuiet(c,now)){c.said.add('idle');arenaComicSay(c,...room.idle());}
    if(room.move&&!c.demo&&!c.shown&&(still>ARENA_COMIC.demo||c.fails>=ARENA_COMIC.fails||stuck>ARENA_COMIC.stuck)&&!c.talk.length){c.demo=now;c.shown=true;arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM]);}
    if(c.demo&&room.demo(c,now-c.demo)){c.demo=0;zumbo.side='x';}
    if(c.room>2&&c.room<8)for(const f of [gorr,zumbo])if(f.netCtl)arenaComicOver(c,f);
    if(still>ARENA_COMIC.hint||c.fails>=ARENA_COMIC.hintFails||stuck>ARENA_COMIC.hintStuck)arenaComicHint(room.move);
    arenaComicTalk(c,now);
}
// Nobody loses here: whoever falls is back at once.
function arenaComicRescue(victim){
    const c=arenaComic,fell=ARENA_COMIC_ROOMS[c.room]?.fell;
    ArenaCore.resetLife(victim,{energy:0});arenaPlaceReturning(victim);arenaPathPuff(victim);c.was.set(victim,0);
    // Each of your falls in the last room leaves them a bit more tired.
    if(victim===c.me&&c.fight)for(const f of [c.gorr,c.zumbo])if(!f.idle)f.hp=Math.max(1,f.hp*.6);
    if(victim===c.me){
        const room=ARENA_COMIC_ROOMS[c.room];c.fails++;
        if(fell&&!c.closing){c.talk.length=0;arenaComicSay(c,...(c.fight?[c.kai?['kai',fell]:['zumbo',ARENA_COMIC_ZUM]]:[['zumbo',ARENA_COMIC_ZUM],['gorr',fell]]));}
        room?.again?.(c);
    }else if(c.fight&&victim!==c.kai)Object.assign(victim,{idle:true,netCtl:arenaNewNetCtl()}); // in the last room, who falls watches the rest
    return true;
}
// ----- Skipping a room: from the pause, only in this level. -----
function arenaComicSkipButton(){
    if(document.getElementById('arenaComicSkip'))return;
    const button=document.createElement('button');button.type='button';button.id='arenaComicSkip';button.className='arena-game-btn';button.textContent=arenaMobileText('Saltar esta sala');
    const resume=document.getElementById('arenaGameResume');resume.after(button);resume.addEventListener('click',()=>{if(arenaComic)arenaComic.back=true;});
    button.onclick=()=>{
        document.getElementById('arenaGameResume').click();const c=arenaComic;if(!c||c.closing)return;
        Object.assign(c,{closing:true,skipped:true,demo:0,freeAt:0,back:false});c.talk.length=0;arenaComicHint('');arenaComicSay(c,['zumbo',ARENA_COMIC_ZUM],['gorr','Claro. Tú ya sabes todo.']);
    };
}
// ----- The last help: a finger that makes the gesture, the button that lights up or the key that the player has. -----
function arenaComicWay(){
    return document.documentElement.classList.contains('arena-mobile-gamepad')?'pad':!document.body.classList.contains('touch-device')?'keys':arenaPortableProfile.touchMode==='touch'?'touch':'joystick';
}
const ARENA_COMIC_BUTTONS=Object.freeze({walk:['touchJoystick'],roam:['touchJoystick'],back:['touchJoystick'],jump:['arenaMobileJump'],hit:['arenaMobileAttack'],up:['arenaMobileAttack'],guard:['arenaMobileGuard'],dash:['arenaMobileGuard'],grab:['arenaMobileGuard','arenaMobileAttack'],special:['arenaMobilePower']});
// Táctil: where each finger goes (share of the width) and what it does there.
const ARENA_COMIC_FINGERS=Object.freeze({walk:[[25,'slide']],roam:[[25,'rise']],back:[[25,'slide']],jump:[[25,'tap']],hit:[[75,'tap']],up:[[75,'rise']],guard:[[25,'hold']],dash:[[25,'flick']],grab:[[25,'hold'],[75,'tap']],special:[[75,'hold']]});
function arenaComicKeys(move){
    const key=action=>arenaKeyLabels(action).split(' / ')[0]||'—',dir=window.arenaKeySchemeValue()==='dir',ahead=arenaComic?.me.facing>=0;
    if(move==='walk')return [key('left'),key('right')];
    if(move==='roam')return ['up','left','down','right'].map(key);
    if(move==='back')return [key(arenaComic?.dir>0?'left':'right')];
    if(move==='hit')return [key(dir?ahead?'hitRight':'hitLeft':'attack')];
    if(move==='up')return dir?[key('hitUp')]:[key('up'),key('attack')];
    if(move==='guard')return [key(dir?ahead?'hitLeft':'hitRight':'guard')];
    if(move==='dash')return dir?[key('right'),key('right')]:[key('dash')];
    return [key(move)];
}
function arenaComicPad(move){return move==='walk'?['◀ ▶']:move==='roam'?['▲ ▼ ◀ ▶']:move==='back'?[arenaComic?.dir>0?'◀':'▶']:move==='up'?['▲',arenaMobilePadLabels('attack')]:[arenaMobilePadLabels(move==='hit'?'attack':move)];}
function arenaComicHint(move){
    const way=arenaComicWay(),key=move&&way+'|'+move,old=document.getElementById('arenaComicHint');
    if((old?.dataset.key||'')===key)return;
    old?.remove();document.querySelectorAll('.arena-comic-finger').forEach(n=>n.remove());document.querySelectorAll('.arena-comic-glow').forEach(n=>n.classList.remove('arena-comic-glow'));
    if(!move)return;
    const box=document.createElement('div'),view=document.getElementById(monitorFocus==='16:9'?'viewport16x9':'viewport9x16');box.id='arenaComicHint';box.dataset.key=key;box.dataset.way=way;box.dataset.noTranslate='';
    const finger=(act,x,y,into=box)=>{const i=document.createElement('i');i.className='arena-comic-finger';i.dataset.act=act;i.style.left=x;i.style.top=y;into.append(i);};
    if(way==='joystick')for(const id of ARENA_COMIC_BUTTONS[move]){
        const button=document.getElementById(id);if(!button)continue;button.classList.add('arena-comic-glow');
        const act={walk:'slide',roam:'rise',back:arenaComic?.dir>0?'slideBack':'slide',up:'rise',dash:'flick'}[move];if(act)finger(act,'50%','50%',button); // what is slid shows the finger over it
    }else if(way==='touch')for(const [x,act] of ARENA_COMIC_FINGERS[move])finger(move==='back'&&arenaComic?.dir>0?'slideBack':act,(arenaMobileFlipNow()?100-x:x)+'%','55%');
    else for(const label of way==='pad'?arenaComicPad(move):arenaComicKeys(move)){const kbd=document.createElement('kbd');kbd.textContent=label;box.append(kbd);}
    view.append(box);
}
const ARENA_COMIC_CSS=`#arenaComicHint{position:absolute;z-index:39;left:0;right:0;bottom:9%;display:flex;justify-content:center;gap:12px;pointer-events:none}
#arenaComicHint kbd{min-width:52px;padding:8px 12px;border:3px solid #0d0b12;border-radius:8px;background:#ffd470;color:#15131f;font:400 30px/1 "Jersey 15",system-ui,sans-serif;text-align:center;box-shadow:0 5px 0 #a8761d;animation:arenaComicKey 1.1s infinite}
#arenaComicHint:is([data-way=touch],[data-way=joystick]){inset:0;display:block}.arena-comic-glow{z-index:9!important}html:not(.arena-comic) #arenaComicSkip{display:none}.arena-comic-finger{position:absolute;width:54px;height:54px;margin:-27px;border:4px solid #fff;border-radius:50%;background:#ffd470cc;box-shadow:0 0 0 3px #0d0b12;animation:arenaComicTap 1.3s infinite}
.arena-comic-finger[data-act=slide]{animation-name:arenaComicSlide;animation-duration:1.8s}.arena-comic-finger[data-act=slideBack]{animation-name:arenaComicSlide;animation-duration:1.8s;animation-direction:reverse}.arena-comic-finger[data-act=flick]{animation-name:arenaComicSlide;animation-duration:.8s}.arena-comic-finger[data-act=rise]{animation-name:arenaComicRise;animation-duration:1.2s}.arena-comic-finger[data-act=hold]{animation-name:arenaComicHold;animation-duration:2.4s}
.arena-comic-glow{outline:6px solid #ffd470!important;outline-offset:3px;animation:arenaComicGlow .7s infinite alternate!important}
@keyframes arenaComicKey{50%{transform:translateY(5px);box-shadow:0 0 0 #a8761d}}
@keyframes arenaComicTap{0%,100%{transform:scale(1.5);opacity:0}35%,65%{transform:scale(1);opacity:1}}
@keyframes arenaComicSlide{0%{transform:none;opacity:0}20%{transform:none;opacity:1}75%{transform:translateX(90px);opacity:1}100%{transform:translateX(90px);opacity:0}}
@keyframes arenaComicRise{0%{transform:none;opacity:0}20%{transform:none;opacity:1}75%{transform:translateY(-90px);opacity:1}100%{transform:translateY(-90px);opacity:0}}
@keyframes arenaComicHold{0%,100%{transform:scale(1.5);opacity:0}15%,85%{transform:scale(1);opacity:1}50%{transform:scale(.82);opacity:1}}
@keyframes arenaComicGlow{from{outline-color:#ffd47055}to{outline-color:#ffd470}}`;
