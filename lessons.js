'use strict'
// Numeric keys are permanent. Ambiguous legacy subjects remain readable in history.
const examDate='2027-06-19'
const geometryId=2,legacyGeometryId=27
const geometry=['TYT/AYT Geometri','#ffb45f','triangle','Doğruda Açılar|Üçgende Açılar|Üçgende Açı ve Kenar Bağıntıları|Üçgende Eşlik ve Benzerlik|Dik Üçgen|İkizkenar ve Eşkenar Üçgen|Üçgende Açıortay|Üçgende Kenarortay|Üçgende Yükseklik|Üçgende Alan|Çokgenler|Dörtgenler|Yamuk|Paralelkenar|Eşkenar Dörtgen|Deltoid|Dikdörtgen|Kare|Çemberde Açı|Çemberde Uzunluk|Dairede Alan|Noktanın ve Doğrunun Analitiği|Çemberin Analitiği|Dönüşüm Geometrisi|Katı Cisimler']
const courses=[
 ['TYT Matematik','#ae97ff','math','Temel Kavramlar|Sayı Basamakları|Faktöriyel|Asal Sayılar ve Asal Çarpanlar|Bölme ve Bölünebilme|EBOB ve EKOK|Rasyonel Sayılar ve Ondalık Gösterim|Birinci Dereceden Denklemler|Birinci Dereceden Eşitsizlikler|Mutlak Değer|Üslü Sayılar|Köklü Sayılar|Özdeşlikler ve Çarpanlara Ayırma|Oran ve Orantı|Sayı Problemleri|Kesir Problemleri|Yaş Problemleri|Yüzde, Kâr ve Zarar Problemleri|Karışım Problemleri|Hareket Problemleri|İşçi ve Havuz Problemleri|Grafik ve Tablo Problemleri|Sayısal ve Sözel Mantık Problemleri|Rutin Olmayan Problemler|Mantık|Kümeler ve Kartezyen Çarpım|Fonksiyonlar|Polinomlar|İkinci Dereceden Denklemler|Permütasyon ve Kombinasyon|Binom Açılımı|Olasılık|Veri ve İstatistik'],
 ['TYT Türkçe','#4bd9bb','book','Sözcükte Anlam|Cümlede Anlam|Paragrafta Anlam ve Yapı|Anlatım Biçimleri ve Düşünceyi Geliştirme Yolları|Ses Bilgisi|Yazım Kuralları|Noktalama İşaretleri|Sözcükte Yapı|İsimler ve İsim Tamlamaları|Sıfatlar ve Sıfat Tamlamaları|Zamirler|Zarflar|Edat, Bağlaç ve Ünlem|Fiiller|Ek Fiil|Fiilimsiler|Fiilde Çatı|Cümlenin Ögeleri|Cümle Türleri|Anlatım Bozuklukları'],
 geometry,
 ['AYT Matematik','#6f9eff','math','Fonksiyonlar ve Uygulamaları|Polinomlar|İkinci Dereceden Denklemler|Karmaşık Sayılar|İkinci Dereceden Fonksiyonlar ve Parabol|İkinci Dereceden Denklem Sistemleri ve Eşitsizlikler|Permütasyon ve Kombinasyon|Binom Açılımı|Olasılık ve Koşullu Olasılık|Trigonometri|Üstel ve Logaritmik Fonksiyonlar|Diziler|Limit ve Süreklilik|Türev|İntegral'],
 ['AYT Edebiyat','#ff83af','book','Anlam ve Yorum|Edebî Türler|Şiir Bilgisi|Edebî Sanatlar|İslamiyet Öncesi Türk Edebiyatı|Geçiş Dönemi Türk Edebiyatı|Halk Edebiyatı|Divan Edebiyatı|Geleneksel Türk Tiyatrosu|Tanzimat Edebiyatı|Servetifünun Edebiyatı|Fecriati Edebiyatı|Millî Edebiyat|Cumhuriyet Dönemi Şiiri|Cumhuriyet Dönemi Romanı ve Hikâyesi|Cumhuriyet Dönemi Tiyatrosu|Öğretici Metinler|Edebî Akımlar|Dünya Edebiyatı'],
 ['Tarih','#f7ca64'],['Coğrafya','#87db80'],['Fizik','#7dd6fb'],['Kimya','#f392de'],['Biyoloji','#96d894'],['Felsefe','#f6a982'],['Din Kültürü','#8ccfe0'],['YDT İngilizce','#80e3fd'],['Diğer','#bfc2d3'],['YDT Almanca','#ff97b9'],['YDT Fransızca','#7aafff'],['YDT Arapça','#9adb69'],['YDT Rusça','#eea8ff'],['Felsefe Grubu','#ffa698'],['Genel çalışma','#bbbcce','clock'],
 ['TYT Tarih','#ff887b','calendar','Tarih ve Zaman|İnsanlığın İlk Dönemleri|Orta Çağ’da Dünya|İlk ve Orta Çağlarda Türk Dünyası|İslam Medeniyetinin Doğuşu|Türklerin İslamiyet’i Kabulü ve İlk Türk İslam Devletleri|Selçuklu Türkiyesi|Osmanlı Devleti’nin Kuruluşu|Osmanlı Devleti’nin Dünya Gücü Olması|Osmanlı Kültür ve Medeniyeti|Osmanlı Devleti’nde Değişim ve Diplomasi|19. Yüzyılda Osmanlı Devleti|20. Yüzyıl Başlarında Osmanlı Devleti|Birinci Dünya Savaşı|Millî Mücadele|Atatürk İlke ve İnkılapları|Atatürk Dönemi Türk Dış Politikası'],
 ['TYT Coğrafya','#95de6d','goal','Doğa ve İnsan|Dünya’nın Şekli ve Hareketleri|Coğrafi Konum|Harita Bilgisi|Atmosfer ve İklim|Dünya’nın Yapısı ve Oluşumu|İç ve Dış Kuvvetler|Türkiye’nin Yer Şekilleri|Su, Toprak ve Bitki Örtüsü|Nüfus ve Göç|Yerleşme|Ekonomik Faaliyetler|Bölgeler ve Ülkeler|Ulaşım|Doğal Afetler|Çevre ve Toplum'],
 ['TYT Felsefe','#e696ff','book','Felsefeye Giriş ve Felsefi Düşünme|Varlık Felsefesi|Bilgi Felsefesi|Bilim Felsefesi|Ahlak Felsefesi|Din Felsefesi|Siyaset Felsefesi|Sanat Felsefesi|Felsefi Okuma ve Yazma|Felsefe Tarihi'],
 ['TYT Din Kültürü','#ffd761','book','Bilgi ve İnanç|Din ve İslam|İslam ve İbadet|Ahlak ve Değerler|Din, Kültür ve Medeniyet|Hz. Muhammed ve Örnekliği|Kur’an ve Yorumu|İslam Düşüncesinde Yorumlar|Din ve Hayat|Dinler ve İnançlar|İslam ve Bilim|Anadolu’da İslam|Tasavvuf|Güncel Dinî Meseleler'],
 ['TYT Fizik','#46d6fc','science','Fizik Bilimine Giriş|Madde ve Özellikleri|Hareket ve Kuvvet|İş, Güç ve Enerji|Isı, Sıcaklık ve Genleşme|Elektrostatik|Elektrik Akımı ve Devreler|Manyetizma|Basınç|Kaldırma Kuvveti|Dalgalar|Optik'],
 ['TYT Kimya','#f999ce','science','Kimya Bilimi|Atom ve Periyodik Sistem|Kimyasal Türler Arası Etkileşimler|Maddenin Hâlleri|Doğa ve Kimya|Kimyanın Temel Kanunları|Mol Kavramı ve Kimyasal Hesaplamalar|Karışımlar|Asitler, Bazlar ve Tuzlar|Kimya Her Yerde'],
 ['TYT Biyoloji','#49c985','science','Canlıların Ortak Özellikleri|Canlıların Temel Bileşenleri|Hücre ve Organeller|Hücre Zarından Madde Geçişleri|Canlıların Sınıflandırılması|Hücre Bölünmeleri ve Üreme|Kalıtım|Biyolojik Çeşitlilik|Ekosistem Ekolojisi|Güncel Çevre Sorunları'],
 geometry,
 ['AYT Fizik','#ff83af','science','Vektörler|Bağıl Hareket|Newton’un Hareket Yasaları|Bir ve İki Boyutta Hareket|İş ve Enerji|İtme ve Çizgisel Momentum|Tork ve Denge|Kütle ve Ağırlık Merkezi|Basit Makineler|Elektriksel Kuvvet ve Elektrik Alan|Elektriksel Potansiyel|Düzgün Elektrik Alan ve Sığa|Manyetizma ve Elektromanyetik İndüksiyon|Alternatif Akım ve Transformatörler|Düzgün Çembersel Hareket|Dönme ve Açısal Momentum|Kütle Çekimi ve Kepler Yasaları|Basit Harmonik Hareket|Dalga Mekaniği|Atom Fiziği ve Radyoaktivite|Modern Fizik'],
 ['AYT Kimya','#a6cefc','science','Modern Atom Teorisi|Gazlar|Sıvı Çözeltiler ve Çözünürlük|Kimyasal Tepkimelerde Enerji|Kimyasal Tepkimelerde Hız|Kimyasal Denge|Asit ve Baz Dengesi|Çözünürlük Dengesi|Kimya ve Elektrik|Karbon Kimyasına Giriş|Organik Bileşikler|Enerji Kaynakları ve Bilimsel Gelişmeler'],
 ['AYT Biyoloji','#bfd955','science','Sinir Sistemi|Endokrin Sistem|Duyu Organları|Destek ve Hareket Sistemi|Sindirim Sistemi|Dolaşım ve Bağışıklık Sistemleri|Solunum Sistemi|Üriner Sistem|Üreme Sistemi ve Embriyonik Gelişim|Komünite ve Popülasyon Ekolojisi|Nükleik Asitler|Genetik Şifre ve Protein Sentezi|Genetik Mühendisliği ve Biyoteknoloji|Fotosentez ve Kemosentez|Hücresel Solunum ve Fermantasyon|Bitki Biyolojisi|Canlılar ve Çevre'],
 ['AYT Tarih-1','#a6cefc','calendar','Tarih ve Zaman|İnsanlığın İlk Dönemleri|Orta Çağ’da Dünya|İlk ve Orta Çağlarda Türk Dünyası|İslam Medeniyetinin Doğuşu|Türklerin İslamiyet’i Kabulü ve İlk Türk İslam Devletleri|Selçuklu Türkiyesi|Osmanlı Devleti’nin Kuruluşu|Osmanlı Devleti’nin Dünya Gücü Olması|Osmanlı Kültür ve Medeniyeti|Osmanlı Devleti’nde Değişim ve Diplomasi|19. Yüzyılda Osmanlı Devleti|20. Yüzyıl Başlarında Osmanlı Devleti|Birinci Dünya Savaşı|Millî Mücadele|Atatürk İlke ve İnkılapları|Atatürk Dönemi Türk Dış Politikası|İki Dünya Savaşı Arasındaki Dönem|İkinci Dünya Savaşı|Soğuk Savaş Dönemi|Yumuşama Dönemi|Küreselleşen Dünya'],
 ['AYT Coğrafya-1','#bfd955','goal','Ekosistemler ve Biyoçeşitlilik|Ekstrem Doğa Olayları|Nüfus Politikaları|Şehirler ve Kırsal Yerleşmeler|Ekonomik Faaliyetler ve Doğal Kaynaklar|Türkiye’de Tarım ve Hayvancılık|Türkiye’de Madenler, Enerji ve Sanayi|Türkiye’de Hizmet Sektörü|Bölgesel Kalkınma Projeleri|Ulaşım ve Ticaret|Kültür Bölgeleri|Ülkeler ve Jeopolitik Konum|Uluslararası Örgütler|Çevre Sorunları ve Sürdürülebilirlik'],
 ['AYT Tarih-2','#eb734c','calendar','Tarih ve Zaman|İnsanlığın İlk Dönemleri|Orta Çağ’da Dünya|İlk ve Orta Çağlarda Türk Dünyası|İslam Medeniyetinin Doğuşu|Türklerin İslamiyet’i Kabulü ve İlk Türk İslam Devletleri|Selçuklu Türkiyesi|Osmanlı Devleti’nin Kuruluşu|Osmanlı Devleti’nin Dünya Gücü Olması|Osmanlı Kültür ve Medeniyeti|Osmanlı Devleti’nde Değişim ve Diplomasi|19. Yüzyılda Osmanlı Devleti|20. Yüzyıl Başlarında Osmanlı Devleti|Birinci Dünya Savaşı|Millî Mücadele|Atatürk İlke ve İnkılapları|Atatürk Dönemi Türk Dış Politikası|İki Dünya Savaşı Arasındaki Dönem|İkinci Dünya Savaşı|Soğuk Savaş Dönemi|Yumuşama Dönemi|Küreselleşen Dünya'],
 ['AYT Coğrafya-2','#34b7b0','goal','Ekosistemler ve Biyoçeşitlilik|Ekstrem Doğa Olayları|Nüfus Politikaları|Şehirler ve Kırsal Yerleşmeler|Ekonomik Faaliyetler ve Doğal Kaynaklar|Türkiye’de Tarım ve Hayvancılık|Türkiye’de Madenler, Enerji ve Sanayi|Türkiye’de Hizmet Sektörü|Bölgesel Kalkınma Projeleri|Ulaşım ve Ticaret|Kültür Bölgeleri|Ülkeler ve Jeopolitik Konum|Uluslararası Örgütler|Çevre Sorunları ve Sürdürülebilirlik'],
 ['AYT Felsefe Grubu','#9577f1','book','Felsefenin Temel Alanları|İlk Çağ Felsefesi|Orta Çağ Felsefesi|Modern ve Çağdaş Felsefe|Psikoloji Bilimi|Psikolojinin Temel Süreçleri|Öğrenme, Bellek ve Düşünme|Ruh Sağlığı|Sosyolojiye Giriş|Birey ve Toplum|Toplumsal Yapı ve Değişme|Kültür ve Toplumsal Kurumlar|Mantığa Giriş|Klasik Mantık|Mantık ve Dil|Sembolik Mantık'],
 ['AYT Din Kültürü','#f0bd81','book','Dünya ve Ahiret|Kur’an’a Göre Hz. Muhammed|Kur’an’da Bazı Kavramlar|İnanç ve Ahlak|İslam Düşüncesinde Yorumlar|İslam ve Bilim|Anadolu’da İslam|Tasavvuf|Güncel Dinî Meseleler|Yahudilik ve Hristiyanlık|Hint ve Çin Dinleri']
]
const subjects=courses.map(c=>c[0]), colors=courses.map(c=>c[1])
// Every screen takes its subjects and topics from this file.
const courseName=s=>subjects[s].replace(/^(TYT\/AYT|TYT|AYT|YDT) /,'')
// Earlier catalogues split these topics. Saved records keep their own wording
// and are only grouped under the current name when read.
const splitTopics={
 'Temel Kavramlar':'Tek ve Çift Sayılar|Pozitif ve Negatif Sayılar|Ardışık Sayılar',
 'Permütasyon ve Kombinasyon':'Permütasyon|Kombinasyon',
 'Limit ve Süreklilik':'Limit|Süreklilik',
 'Türev':'Türev Uygulamaları',
 'İntegral':'Belirsiz İntegral|Belirli İntegral|İntegral ile Alan Hesabı',
 'Modern Fizik':'Modern Fiziğin Teknolojideki Uygulamaları',
 'Organik Bileşikler':'Hidrokarbonlar|Alkoller ve Eterler|Aldehitler ve Ketonlar|Karboksilik Asitler ve Esterler',
 'Fotosentez ve Kemosentez':'Fotosentez|Kemosentez'
}
const joinedTopics=Object.fromEntries(Object.entries(splitTopics).flatMap(([name,old])=>old.split('|').map(x=>[x,name])))
const topicName=name=>Object.hasOwn(joinedTopics,name)?joinedTopics[name]:name
const tile=s=>`<span class="tile" style="--c:${colors[s]}">${ic(courses[s][2]||'book')}</span>`
const dot=s=>`<i class="dot" style="--c:${colors[s]}"></i>`
const langs=[12,14,15,16,17],common=[1,0,20,21,22,23,24,25,26]
const advanced={SAY:[3,28,29,30],EA:[3,4,31,32],SÖZ:[4,31,32,33,34,35,36],TYT:[],DİL:[]}
const topicList=s=>langs.includes(s)?'Kelime Bilgisi|Dil Bilgisi|Boşluk Doldurma|Cümle Tamamlama|Çeviri|Paragraf ve Okuduğunu Anlama|Diyalog Tamamlama|Duruma Uygun İfade|Anlamca En Yakın Cümle|Paragraf Tamamlama|Anlam Bütünlüğünü Bozan Cümle'.split('|'):(courses[s]?.[3]||'').split('|').filter(Boolean)
function groups(p=db){
 const a=p.track?advanced[p.track]:[...new Set(Object.values(advanced).flat())]
 const y=p.track==='DİL'?(langs.includes(p.lang)?[p.lang]:langs):p.track?[]:langs
 return [['TYT',common],['TYT/AYT',[geometryId]],['AYT',a],['YDT',y]].filter(([,xs])=>xs.length)
}
function relevant(s){return s===19||groups().some(([,ids])=>ids.includes(s))}
function courseOptions(selected=19){
 const option=i=>`<option value="${i}" ${selected===i?'selected':''}>${subjects[i]}</option>`
 return ((selected!=null&&!relevant(selected))?option(selected):'')+option(19)+groups().map(([g,idx])=>`<optgroup label="${g}">${idx.map(option).join('')}</optgroup>`).join('')
}
const units=['test','gün','sayfa','soru','bölüm','ünite','video','deneme']
const unitPicker=unit=>`<label>Birim<select name="unit">${[...new Set([...units,unit])].map(u=>`<option value="${esc(u)}" ${unit===u?'selected':''}>${esc(u[0].toLocaleUpperCase('tr')+u.slice(1))}</option>`).join('')}</select></label>`
const oneBook=id=>db.books.find(b=>b.id===id)
function sourceLabel(o){
 const book=oneBook(o.bookId),line=book?.outline?.find(x=>x.id===o.lineId)
 const part=line?(line.name===o.name?line.chapter:lineName(line)):o.lineLabel
 return [book?.name||o.src,part&&part!==o.name?part:''].filter(Boolean).join(' · ')
}
function matching(s){return db.books.filter(b=>b.s===s||b.s===19||s===19&&relevant(b.s))}
function sourceOptions(s,old={}){
 const books=matching(s),chosen=old.bookId?oneBook(old.bookId):books.find(b=>b.name===old.src)
 if(chosen&&!books.includes(chosen))books.push(chosen)
 return `<option value="">${books.length?'Kaynak seçmeden devam et':'Bu ders için kaynak eklenmemiş'}</option>`+
  (!chosen&&old.src?`<option selected value="previous">${esc(old.src)} · eski kayıt</option>`:'')+
  books.map(b=>`<option value="${esc(b.id)}" ${b===chosen?'selected':''}>${esc(b.name)}${s===19?' · '+subjects[b.s]:''}</option>`).join('')
}
function sourcePicker(s,o){return `<label>Kaynak (isteğe bağlı)<select name="bookId">${sourceOptions(s,o)}</select></label>`}
function linkBook(f,o={}){
 const book=oneBook(f.bookId)
 return {s:+f.s===19&&book?book.s:+f.s,bookId:book?.id||'',src:book?.name||(f.bookId==='previous'?o.src:'')}
}
function sourceWire(o={}){
 const form=dlg.querySelector('form'),{s,bookId}=form.elements
 bookId.addEventListener('change',()=>{
  const book=oneBook(bookId.value)
  if(+s.value===19&&book&&book.s!==19){
   s.value=String(book.s)
   s.dispatchEvent(new Event('change'))
   bookId.value=book.id
  }
 })
 s.addEventListener('change',()=>{bookId.innerHTML=sourceOptions(+s.value,+s.value===o.s?o:{})})
}
function manual(){
 modal('Süre ekle',subject(19)+sourcePicker(19)+'<div id="manualTopic" hidden></div>'+
  dateField('Tarih','d',page==='istatistik'&&selectedDay||now(),{max:now(),steps:true})+
  '<div class="task-plan">'+durationField('Süre','min',30,{clear:''})+durationField('Başlangıç saati','startTime','',{clock:true,clear:'Saati kaldır'})+'</div>',f=>{
  const ms=f.min*60000
  if(ms<=0||ms>86400000)return error('1 dakika ile 24 saat arasında bir süre gir.')
  const book=oneBook(f.bookId),line=book?.outline?.find(x=>x.id===f.lineId)
  const info={...linkBook(f),lineId:line?.id||'',lineLabel:line?lineName(line):''}
  let rows=[{d:f.d,ms}]
  if(f.startTime){
   // Before six the clock belongs to the night after the chosen day.
   let start=+new Date(f.d+'T'+f.startTime)
   if(f.startTime<'06:00'&&start+86400000+ms<=Date.now())start+=86400000
   if(!Number.isFinite(start)||start+ms>Date.now())return error('Başlangıcı kontrol et. Bitiş saati gelecekte olamaz.')
   rows=capture({parts:[[start,start+ms]]})
  }
  db.sessions.unshift(...rows.reverse().map(r=>({id:id(),...r,...info})))
  if(page==='istatistik'){anchor=f.d;selectedDay=f.d}
  return duration(ms)+' eklendi'
 })
 sourceWire()
 const form=dlg.querySelector('form'),{s,bookId}=form.elements
 bindDate(form,'d');bindDuration(form,'min');bindDuration(form,'startTime')
 const update=()=>{const holder=$('#manualTopic');holder.innerHTML=topicSelect(oneBook(bookId.value));holder.hidden=!holder.innerHTML}
 s.addEventListener('change',update);bookId.addEventListener('change',update)
}
// Subskills are search terms, not extra rows in the study plan.
const aliases={
 'Asal Sayılar ve Asal Çarpanlar':'aralarında asal bölen sayısı asal çarpanlara ayırma',
 'Rasyonel Sayılar ve Ondalık Gösterim':'kesir devirli ondalık',
 'Sayı Problemleri':'sayı kesir problemleri',
 'Kesir Problemleri':'sayı kesir problemleri',
 'Dik Üçgen':'özel üçgenler pisagor',
 'İkizkenar ve Eşkenar Üçgen':'özel üçgenler',
 'İsimler ve İsim Tamlamaları':'isim ad sözcük türleri',
 'Sıfatlar ve Sıfat Tamlamaları':'ön ad sözcük türleri',
 'Zamirler':'adıl sözcük türleri',
 'Zarflar':'belirteç sözcük türleri',
 'Edat, Bağlaç ve Ünlem':'ilgeç sözcük türleri',
 'Türev':'teğet ekstremum maksimum minimum',
 'Temel Kavramlar':'parite işaret sayı çeşitleri asal doğal tam reel gerçek pozitif negatif sayılar faktöriyel sayı kümeleri işlem önceliği',
 'EBOB ve EKOK':'obeb okek ortak bölen ortak kat',
 'Kümeler ve Kartezyen Çarpım':'venn küme işlemleri sıralı ikili',
 'Üslü Sayılar':'üslü ifadeler kuvvetler',
 'Köklü Sayılar':'karekök köklü ifadeler',
 'Sayı Basamakları':'çözümleme basamak değeri',
 'Rasyonel Sayılar':'ondalık devirli kesirler',
 'Birinci Dereceden Denklemler':'1 derece denklem çözme bir bilinmeyenli iki bilinmeyenli doğrusal lineer',
 'Birinci Dereceden Eşitsizlikler':'1 derece basit eşitsizlikler aralık',
 'İkinci Dereceden Denklemler':'2 derece diskriminant kökler toplamı delta',
 'Sayı ve Kesir Problemleri':'sayı problemleri kesir problemi',
 'İşçi ve Havuz Problemleri':'iş zaman musluk',
 'Yüzde, Kâr ve Zarar Problemleri':'faiz indirim kazanç alış satış',
 'Hareket Problemleri':'yol hız zaman',
 'Permütasyon ve Kombinasyon':'sayma sıralama seçme',
 'Veri ve İstatistik':'medyan mod ortalama standart sapma',
 'Fonksiyonlar ve Uygulamaları':'bileşke ters fonksiyon grafik',
 'Dörtgenler ve Özel Dörtgenler':'kare dikdörtgen yamuk paralelkenar eşkenar deltoid',
 'Noktanın ve Doğrunun Analitiği':'analitik geometri eğim',
 'Katı Cisimler':'prizma piramit küre silindir koni',
 'Özel Üçgenler':'dik ikizkenar eşkenar pisagor',
 'Sözcükte Anlam':'kelime deyim atasözü mecaz',
 'Ses Bilgisi':'ses olayları ünlü ünsüz uyumu ses düşmesi',
 'Fiilimsiler':'eylemsi isim fiil sıfat fiil zarf fiil',
 'Cümlenin Ögeleri':'yüklem özne nesne tümleç öğeleri',
 'Sözcük Türleri':'isim ad sıfat zamir zarf edat bağlaç ünlem',
 'Sözcükte Yapı':'kök ek yapım çekim',
 'Paragrafta Anlam ve Yapı':'ana düşünce yardımcı düşünce başlık akış paragraf tamamlama',
 'Edebî Sanatlar':'söz sanatları teşbih benzetme',
 'Felsefe Tarihi':'ilk çağ orta çağ modern çağdaş yüzyıl',
 'Mantık':'önerme niceleyiciler',
 'Servetifünun Edebiyatı':'servet i fünun edebiyatı cedide',
 'Fecriati Edebiyatı':'fecr i ati',
 'Toplumsal Yapı ve Değişme':'sosyoloji tabakalaşma',
 'Elektrik Akımı ve Devreler':'direnç ohm potansiyel farkı',
 'Dalga Mekaniği':'kırınım girişim doppler elektromanyetik dalgalar',
 'Atom Fiziği ve Radyoaktivite':'büyük patlama parçacık fiziği',
 'Basınç':'katı sıvı gaz',
 'Modern Fizik':'fotoelektrik compton görelilik',
 'Hücre Bölünmeleri ve Üreme':'mitoz mayoz eşeyli eşeysiz',
 'Dolaşım ve Bağışıklık Sistemleri':'kan kalp lenf savunma',
 'Sinir Sistemi':'nöron beyin refleks',
 'Nükleik Asitler':'dna rna',
 'Hücre Zarından Madde Geçişleri':'difüzyon ozmoz aktif taşıma',
 'Organik Bileşikler':'organik kimya hidrokarbonlar alkan alken alkin karbonil',
 'Kimya ve Elektrik':'elektrokimya pil elektroliz redoks',
 'Optik':'ayna mercek kırılma yansıma ışık',
 'Bir ve İki Boyutta Hareket':'atışlar serbest düşme',
 'İç ve Dış Kuvvetler':'deprem volkanizma akarsu buzul',
 'Atmosfer ve İklim':'rüzgar sıcaklık nem yağış basınç',
 'Türkiye’de Hizmet Sektörü':'turizm ulaşım ticaret',
 'İlk ve Orta Çağlarda Türk Dünyası':'asya hun göktürk uygur ilk türk devletleri',
 'Osmanlı Devleti’nin Kuruluşu':'beylikten devlete osmanlı',
 'Osmanlı Devleti’nin Dünya Gücü Olması':'yükselme fatih istanbul fethi kanuni',
 'Millî Mücadele':'kurtuluş savaşı kongreler cepheler',
 'Selçuklu Türkiyesi':'anadolu selçukluları beylikler'
}
const simpleText=value=>String(value).toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').replace(/[^a-z0-9]+/g,' ').trim()
function topicMatches(title,query){
 const text=simpleText([title,aliases[title],splitTopics[title]].join(' '))
 return simpleText(query).split(' ').every(word=>text.includes(word))
}
function filterCatalog(field,select){
 const original=select.innerHTML
 const results=$('#topicMatches')
 field.oninput=()=>{
  const q=field.value.trim()
  select.innerHTML=original
  select.value=''
  select.dispatchEvent(new Event('input'))
  results.replaceChildren()
  if(!q)return
  const rows=[...select.options].filter(x=>x.value)
  for(const opt of rows)if(!topicMatches(opt.textContent,q))opt.remove()
  for(const g of select.querySelectorAll('optgroup'))if(!g.children.length)g.remove()
  const matches=[...select.options].filter(x=>x.value)
  if(!matches.length)results.textContent='Eşleşme yok. Başka bir sözcük deneyebilir veya konuyu elle yazabilirsin.'
  for(const opt of matches.slice(0,8)){
   const button=document.createElement('button')
   button.type='button'
   button.textContent=[opt.parentElement.label,opt.textContent].filter(Boolean).join(' · ')
   button.onclick=()=>{
    opt.selected=true
    select.dispatchEvent(new Event('input'))
    results.replaceChildren()
   }
   results.append(button)
  }
  if(matches.length>8)results.append('Diğer sonuçlar aşağıdaki listede.')
 }
}
