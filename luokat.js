// Oletusluokat ja sanalista. Sanalistan merkit: ^ = sanan alku, $ = sanan loppu.
// Taso 1 voittaa tason 2, joka voittaa tason 3. Saman tason sisällä pisin osuma voittaa.
const CATS=[
 {id:'ruoka',name:'Ruoka',subs:[['maito','Maitotuotteet'],['liha','Liha'],['kala','Kala'],['muna','Munat'],['hevi','Hedelmät ja vihannekset'],['leipa','Leipä'],['kuiva','Kuiva-aineet'],['valmis','Valmisruoka'],['juoma','Juomat'],['kahvi','Kahvi ja tee'],['herkku','Herkut']]},
 {id:'koti',name:'Koti',subs:[['asunto','Asuminen'],['sahko','Sähkö ja netti'],['siivous','Siivous ja pyykki'],['hygienia','Hygienia']]},
 {id:'auto',name:'Auto',subs:[['bensa','Polttoaine'],['huolto','Huolto'],['vakuutus','Vakuutus'],['parkki','Pysäköinti']]},
 {id:'muut',name:'Muut',subs:[['terveys','Terveys'],['vapaa','Vapaa-aika'],['vaate','Vaatteet'],['ravintola','Ravintolat'],['seka','Sekalaiset']]}
].map(c=>({...c,subs:c.subs.map(([id,name])=>({id,name}))}));
const WORDS=[
{ // erityistapaukset ja yhdyssanat
 kuiva:'maapähkinävoi,pähkinävoi,mantelivoi,kookosmaito,kermaperunajauhe,vaniljakastike,kastikepohja,lihaliemi,kanaliemi,kasvisliemi,kalaliemi,liemikuutio,fondi,perunajauho,maissijauho,kaurahiutale,puurohiutale,tomaattimurska,tomaattipyree,tomaattisose,ketsuppi,sinappi,majoneesi,oliiviöljy,rypsiöljy,ruokaöljy,kookosöljy,kaakaojauhe,leivinjauhe,vaniljasokeri,korppujauho,tortilla,taco,nuudeli,maissilas,hernekeittoaines',
 maito:'kaurajuoma,kauramaito,soijajuoma,mantelijuoma,riisijuoma,maitojuoma,kaurafraiche,kaurakerma,ruokakerma,vispikerma,kermaviili,creme fraiche,ranskankerma,raejuusto,tuorejuusto,leipäjuusto,sulatejuusto,fetajuusto,piimä,oivariini,margariini,kasvirasvalevite,maustettu rahka,rahkajuoma,jogurttijuoma,proteiinirahka,proteiinivanukas,vanukas,viili$',
 herkku:'maitosuklaa,jäätelö,mehujää,perunalastu,juustonaksu,suklaakeksi,täytekeksi,kaurakeksi,voileipäkeksi,pähkinäsekoitus,suolapähkinä,donitsi,munkki,wienerpulla,korvapuusti',
 valmis:'maksalaatikko,makaronilaatikko,lihamakaronilaatikko,kinkkukiusaus,kiusaus,perunasalaatti,italiansalaatti,lihapiirakka,karjalanpiirakka,riisipiirakka,pinaattiohukai,pinaattilettu,veriohukai,kalakukko,ranskalaiset,ranskanperuna,lohkoperuna,perunamuusi,kasvispihvi,lihapyöryk,kebab,hampurilaisateria,kolmioleipä,täytetty',
 liha:'lihapulla$,paistisuikale,fileesuikale,lenkkimakkara,sininen lenkki,^lenkki,hampurilaispihvi,jauhelihapihvi,broilerinjauheliha,broilerin fil,broilerin sui,leikkele,lauantaimakkara,maksamakkara,maksapastei,nakki,nakit,meetvursti',
 kala:'kalapuiko,kalapulla,tonnikala,kirjolohi,savulohi,graavilohi,lohifile',
 hygienia:'vaihtoharja,hammasharja,hammastahna,hammaslanka,suuvesi,wc-paperi,wc paperi,vessapaperi,nenäliina,kuukautis,terveysside,tamponi,pikkuhousunsuoja,vaippa,vaipat,partaterä,partavaahto,käsisaippua,kasvovoide,käsivoide,vartalovoide,kosteusvoide,aurinkovoide,vanupuikko,vanulap,easyclean refill',
 siivous:'pyykinpesu,huuhteluaine,easy clean,konetiski,astianpesu,tiskiaine,tiskihar,tiskirät,puhdistus,yleispuhdist,talouspaperi,roskapussi,jätepussi,roskasäkki,muovipussi,muovikassi,paperikassi,ostoskassi,biojätepussi,leivinpaperi,tuorekelmu,elmukelmu,alumiinifolio,pakastuspussi,pakastepussi,mikrokuituliina,siivousliina,tahranpoist,pesutabl',
 kahvi:'suodatinkahvi,suodatinjauh,mokka,kahvipapu,pikakahvi,kahvikapseli,kahvimaito,jääkahvi$',
 leipa:'hampurilaissämpylä,pehmopala,pehmopaahto,paahtoleipä,ruisleipä,näkkileipä,kaurapala,reissumies,hapankorppu,ruispala,ruisnappi',
 hevi:'kirsikkatomaatti,pakasteherne,pakastemansikka,pakastemustikka,wokvihannes,keittojuures,kevätsipuli,punasipuli,valkosipuli,munakoiso,jääsalaatti,jäävuorisalaatti,tomaatti suomi',
 juoma:'energiajuoma,kivennäisvesi,appelsiinimehu,omenamehu,mehukeitto,kaljajuoma,virvoitusjuoma,kotikalja,urheilujuoma,hyvinvointijuoma,pantti,pullopalaut',
 bensa:'95e10,98e5,95 e10,98 e5,bensiini,diesel,polttoaine,polttoneste',
 huolto:'tuulilasinpesu,lasinpesuneste,moottoriöljy,autonpesu,autopesu,renkaanvaih,renkaat,katsastus,jäähdytinneste,pyyhkijänsul',
 vakuutus:'autovakuutus,liikennevakuutus,kaskovakuutus,ajoneuvovero',
 parkki:'pysäköinti,parkkimaksu,parkkihalli,easypark,moovy',
 vapaa:'aikakauslehti,sanomalehti,iltalehti,ilta-sanomat,kissanruoka,koiranruoka,kissanhiekka,netflix,spotify,elokuva',
 terveys:'särkylääke,ibuprofe,burana,panadol,parasetamol,laastari,d-vitamiini,vitamiini,nenäsuihke,yskänlääke,apteekki,hammaslääk,kuumemittari'
},{ // tuotetyypit
 maito:'jogurt,rahka,juusto,edam,emmental,gouda,mozzarella,halloumi,cheddar,aura,oltermanni,kerma$,kefiiri,skyr,laktoositon maito,kevytmaito,täysmaito,rasvaton maito,^voi$,^feta',
 herkku:'suklaa,karkki,karamelli,makeinen,makeiset,lakritsi,salmiakki,^keksi,keksi$,keksit,sipsi,popcorn,snacks,^pulla,pulla$,pullat,kakku,leivos,muffin,piparkaku,pastilli,purukumi,toffee,irtokark,patukka,fazerina,domino',
 valmis:'pizza,keitto$,laatikko$,lasagne,^ateria,ateria$,mikroateria,risotto,^wok$,sushi,hampurilai,^burger,burger$,piirakka,pasteija,curry$,pyttipannu,^sose$,lastenruoka,hummus,falafel,^nugget,nugget',
 leipa:'leipä,leivät,sämpylä,patonki,rieska,croissant,ciabatta,limppu,bagel,korppu$,korput,^näkki,oululainen,vaasan,ruispuikula',
 juoma:'mehu$,mehut,^mehu,limsa,limonadi,^cola,cola$,coca-cola,pepsi,fanta,sprite,^jaffa,^olut,olut$,^oluet,siideri,lonkero,^viini,viini$,^vesi,vesi$,vichy,smoothie,tuoremehu,juoma$,novelle,battery,red bull',
 kahvi:'kahvi,^tee$,^teetä,vihreä tee,musta tee,espresso,cappuccino,^latte,teepussi',
 kuiva:'makaroni,spagetti,spaghetti,^pasta,pasta$,penne,fusilli,riisi,jauho,hiutale,mysli,^muro,murot,puuro,^sokeri,sokeri$,^suola,suola$,mauste,pippuri$,kaneli,curryjauhe,kastike,hillo,hunaja,säilyke,^öljy,öljy$,etikka,papu$,pavut,linssi,kikherne,couscous,bulgur,pähkinä,manteli,siemen,rusina,liemi,siirappi,pesto,salsa,soija',
 hygienia:'shampoo,hoitoaine,saippua,deodor,suihkugeel,suihkusaip,hajuvesi,^voide,voide$,meikki,ripsiväri,sheiv,parran',
 siivous:'pesuaine,pesuneste,pesujauhe,^fairy,^servet,kynttilä,sieni$ siivous,puhdistusaine',
 vaate:'sukka$,sukat,^paita,paita$,t-paita,housut,^takki,takki$,kengät,^kenkä,sukkahous,alushous,boxer,hanska,käsine$,^pipo,^mekko',
 asunto:'^vuokra,vuokra$,yhtiövastike,vastike$,asuntolaina,^laina,kotivakuutus',
 sahko:'sähkö,energia oy,^netti,nettiliitt,laajakaista,puhelinlasku,elisa,^telia,^dna$,vesimaksu,vesilasku',
 ravintola:'ravintola,lounas,kahvila,pizzeria,mcdonald,hesburger,burger king,^wolt,foodora,subway',
 huolto:'autohuolto,^huolto,varaosa',
 vapaa:'^lehti,lehti$,^kirja,^peli$,lelu,kukkakimp,^kortti,^lippu,konsertti,kuntosali',
 terveys:'lääke,lääkäri,terveys,^resepti'
},{ // raaka-aineet ja maut
 maito:'maito',
 liha:'jauheliha,broiler,^kana$,^kanan,kinkku,makkara,pekoni,nauta,^sika,possu,kalkkuna,lammas,^poro,karjalanpaisti,sisäfile,ulkofile,^pihvi,pihvi$,^file,porsaan,liha',
 kala:'^lohi,lohi$,seiti,^siika,silakka,^silli,^katkarap,katkarapu,^kala$,^kalaa,kuha$,^ahven,muikku,sardiini,anjovis,mäti$,äyriäi,^surimi,^turska',
 muna:'kananmuna,^muna,munat,vapaan kanan,vapaa mun,vapaan mun,virikekan,luomumuna',
 hevi:'banaani,omena,appelsiini,mandariini,klementiini,satsuma,sitruuna,limetti,^lime,päärynä,luumu,persikka,nektariini,viinirypäle,rypäle,mansikka,mustikka,vadelma,karpalo,puolukka,herukka,^marja,marja$,marjat,kiivi,ananas,mango,avokado,meloni,granaattiom,kirsikka,tomaat,kurkku,salaatti,rucola,pinaatti,kaali,parsakaali,porkkana,peruna,sipuli,paprika,chili,inkivääri,punajuuri,lanttu,nauris,palsternakka,selleri,purjo,herne,maissi,kesäkurpitsa,kurpitsa,herkkusien,^sieni,sieni$,kantarelli,basilika,persilja,^tilli,ruohosipuli,^yrtti,retiisi,parsa,bataatti,vihannes,hedelm,juures',
 leipa:'^ruis,paahto$'
}];
const RULES=WORDS.map(t=>Object.entries(t).flatMap(([k,w])=>w.split(',').map(s=>{const a=s.startsWith('^'),b=s.endsWith('$');return{k,s:s.replace(/^\^|\$$/g,'').toUpperCase(),a,b}})));
const NM=s=>String(s).toUpperCase().replace(/[^A-ZÅÄÖ0-9&-]+/g,' ').trim();
// oppimisavain: nimi ilman määriä ja pakkauskokoja
const KEY=s=>NM(String(s).replace(/\d+([.,]\d+)?\s*(KPL|KG|G|L|DL|CL|ML|PKT|%|X)?(?![A-ZÅÄÖ])/gi,' '))||NM(s);
const ISL=c=>!!c&&/[A-ZÅÄÖ0-9]/.test(c);
function guess(name){
  const n=NM(name);
  for(const t of RULES){let best=null;
    for(const r of t){let i=n.indexOf(r.s);while(i>=0){if((!r.a||!ISL(n[i-1]))&&(!r.b||!ISL(n[i+r.s.length]))){if(!best||r.s.length>best.s.length)best=r;break}i=n.indexOf(r.s,i+1)}}
    if(best)return best.k}
  // K-kuitti katkaisee pitkät nimet: vertaa katkenneita sanoja sanojen alkuihin
  if(name.length>=24){for(const w of n.split(' ').reverse())if(w.length>=4)for(const t of RULES){const ks=new Set(t.filter(r=>r.s.startsWith(w)).map(r=>r.k));if(ks.size===1)return[...ks][0]}}
  return null;
}
