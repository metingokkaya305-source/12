import { BLOCKS } from '../engine/constants';

export type GuideCategory =
  | 'Tümü'
  | 'Define & Yenilikler'
  | 'Madenler & Aletler'
  | 'Yemek & Fırın'
  | 'Tarım & Bitkiler'
  | 'Hayvanlar'
  | 'Eşyalar & Kontroller';

export const GUIDE_CATEGORIES: GuideCategory[] = [
  'Tümü',
  'Define & Yenilikler',
  'Madenler & Aletler',
  'Yemek & Fırın',
  'Tarım & Bitkiler',
  'Hayvanlar',
  'Eşyalar & Kontroller',
];

export type GuideIconType =
  | 'pickaxe'
  | 'flame'
  | 'gem'
  | 'tree'
  | 'utensils'
  | 'fish'
  | 'wheat'
  | 'sprout'
  | 'heart'
  | 'egg'
  | 'gamepad'
  | 'ladder'
  | 'chest'
  | 'crown'
  | 'milk'
  | 'backpack'
  | 'hand'
  | 'wand'
  | 'sparkles'
  | 'footprints'
  | 'map'
  | 'camera'
  | 'palette'
  | 'music'
  | 'bird'
  | 'hammer';

export interface GuideStep {
  label: string;
  itemId?: number;
  iconType?: GuideIconType;
}

export interface GuideEntry {
  id: string;
  category: Exclude<GuideCategory, 'Tümü'>;
  title: string;
  blockId?: number;
  iconType: GuideIconType;
  keywords: string[];
  summary: string;
  whereToFind: string;
  steps: GuideStep[];
  craftRecipeId?: string;
}

export const GUIDE_ENTRIES: GuideEntry[] = [
  // ===================== DEFİNE & YENİLİKLER (8 YAŞ DOSTU) =====================
  {
    id: 'treasure-maps-guide',
    category: 'Define & Yenilikler',
    title: 'Define Haritası: Gizli Hazineleri Nasıl Bulurum?',
    blockId: BLOCKS.TREASURE_MAP,
    iconType: 'map',
    keywords: ['define', 'harita', 'define haritası', 'x işareti', 'hazine', 'sıcak soğuk', 'pusula'],
    summary:
      'İngilizce ve Matematik sorularını çözdüğünde ya da yan görevleri bitirdiğinde Define Haritası kazanırsın! Haritadaki kırmızı X işaretini takip edip gizli hazineyi bul!',
    whereToFind: 'Harita sadece ders başarısı veya Çiftçilik / Kaşif mini görevleriyle kazanılır.',
    steps: [
      { label: 'Günlük İngilizce/Matematik hedefini veya kenardaki mini görevi tamamla → +1 Define Haritası kazan!', itemId: BLOCKS.TREASURE_MAP },
      { label: 'Haritayı eline al ve "Haritayı Aç" düğmesine bas; pusulaya ve kırmızı X işaretine bak.', iconType: 'map' },
      { label: '"Çok Yaklaştın!" yazısını ve göğe çıkan altın ışığı görünce sandığı aç ya da madeni kır!', itemId: BLOCKS.DIAMOND_ITEM },
    ],
  },
  {
    id: 'farming-explorer-quests',
    category: 'Define & Yenilikler',
    title: 'Çiftçilik ve Kaşif Mini Görevleri',
    blockId: BLOCKS.WHEAT_ITEM,
    iconType: 'wheat',
    keywords: ['görev', 'mini görev', 'çiftçilik', 'buğday', 'süt', 'balık', 'tepe', 'define haritası'],
    summary:
      'Ekranın sol kenarında senin için tatlı görevler çıkar! Buğday biçmek, inekten süt sağmak, balık tutmak veya yüksek bir tepeye çıkmak sana Define Haritası kazandırır.',
    whereToFind: 'Oyun ekranının sol tarafındaki "Kaşif Görevi" kutusunda hep seni bekler.',
    steps: [
      { label: 'Sol taraftaki görev kutusunu oku (örneğin: "Tarladan 3 buğday hasat et").', itemId: BLOCKS.WHEAT_ITEM },
      { label: 'Görevi yaptıkça çubuk yeşil olur ve adım adım dolar.', iconType: 'sprout' },
      { label: 'Görev bitince +1 Define Haritası çantana otomatik gelir!', itemId: BLOCKS.TREASURE_MAP },
    ],
  },
  {
    id: 'cici-kus-limon',
    category: 'Define & Yenilikler',
    title: 'Cici Kuş Limon (Senin Sevimli Muhabbet Kuşun)',
    iconType: 'bird',
    keywords: ['cici kuş', 'limon', 'kuş', 'muhabbet kuşu', 'omuz', 'konuşma'],
    summary:
      'Limon, evinin yakınında yaşayan sarı-yeşil bir muhabbet kuşu! Yanına gidip dokunduğunda omzuna konar ve seninle tatlı tatlı konuşur.',
    whereToFind: 'Başlangıç evinin içinde veya bahçesinde tünerken görebilirsin.',
    steps: [
      { label: 'Limon’a yaklaş ve dokun → Omzuna konar ya da neşeyle etrafında uçar!', iconType: 'bird' },
      { label: '"Cici kuş", "Babacık babacık", "Ezgicik!" diye cikleyerek konuşur.', iconType: 'heart' },
      { label: 'Sen yürürken Limon da seninle birlikte her yere gelir!', iconType: 'sparkles' },
    ],
  },
  {
    id: 'ezgi-ada-villa',
    category: 'Define & Yenilikler',
    title: "Ezgi Ada'nın 4 Katlı Lüks Villası & Altın Yuva",
    blockId: BLOCKS.GOLDEN_NEST,
    iconType: 'crown',
    keywords: ['villa', 'ezgi ada', '4 katlı', 'havuz', 'akvaryum', 'sinema', 'piyano', 'altın yuva', 'teleskop', 'elmas sandık'],
    summary:
      "Köy merkezinin hemen dışındaki harika 4 katlı lüks villa yalnızca Ezgi Ada'ya aittir! Bahçesinde yüzme havuzu, 1. katta akvaryumlu ada mutfak, 2. katta sinema, piyano ve Cici Kuş'un Altın Yuvası, 3. katta kraliyet yatağı ve Kilitli Elmas Sandıklar, 4. katta ise Gözlem Teleskobu bulunur.",
    whereToFind: "Köy girişinin sol tarafında düz zeminde duran özel 4 katlı malikanedir.",
    steps: [
      { label: 'Villa girişinde doğarsın; kilit ve elmas sandıklar sadece sana özeldir.', iconType: 'crown' },
      { label: '2. kattaki Altın Yuva üzerinde Cici Kuş Limon dinlenir.', itemId: BLOCKS.GOLDEN_NEST },
      { label: '4. kattaki Gözlem Teleskobu ile köyü ve gökyüzünü izle!', iconType: 'camera' },
    ],
  },
  {
    id: 'dragon-combat-taming',
    category: 'Define & Yenilikler',
    title: "Ejderha Saldırısı, Savaş Araçları, %10 Eğitme & Altın Maymuncuk",
    blockId: BLOCKS.DRAGON_SHIELD,
    iconType: 'wand',
    keywords: ['ejderha', 'dişsiz', 'gece öfkesi', 'kalkan', 'buz oku', 'yıldırım', 'eğitme', 'altın maymuncuk', 'maymuncuk'],
    summary:
      "Ayda bir gökyüzünden ejderhalar saldırıya gelir! Ejderha Kalkanı, Buz Oku ve Yıldırım Asası ile savaşabilirsin. Canı %35 altına inince %10 şansla Dişsiz'i evcilleştirip sırtına binebilirsin! Zorlu görevlerle Altın Maymuncuk kazanıp botların evine girebilirsin.",
    whereToFind: 'Gökyüzü akınlarında veya Kaşif/Kılavuz menüsünden test edebilirsin.',
    steps: [
      { label: 'Ejderha Kalkanı ile ateş toplarını blokla, Buz Oku ve Yıldırım Asası ile ejderhaları zayıflat!', itemId: BLOCKS.DRAGON_SHIELD },
      { label: 'Canı %35 altına inince yakalama dene (%10 ihtimalle Dişsiz senin olur ve sırtına binebilirsin!)', iconType: 'heart' },
      { label: 'Özel görev ödülü Altın Maymuncuk ile botların evindeki eşyaları geri al!', itemId: BLOCKS.GOLDEN_LOCKPICK },
    ],
  },
  {
    id: 'mermaid-necklace-guide',
    category: 'Define & Yenilikler',
    title: 'Deniz Kızı Kolyesi',
    blockId: BLOCKS.MERMAID_NECKLACE,
    iconType: 'sparkles',
    keywords: ['deniz kızı', 'kolye', 'sihirli kolye', 'kuyruk', 'mermod', 'batık gemi', 'yunus', 'mercan', 'derin deniz'],
    summary:
      'Envanterden Sihirli Kolyeyi takıp derin sulara atlayın! Turkuaz, Pembe, Mor veya Altın renklerden birini seçtiğinde suda 3 eklemli dalgalı deniz kızı kuyruğuna dönüşür ve sınırsız nefesle hızla yüzersin.',
    whereToFind: 'Üretim gerekmez! Tüm renklerdeki Sihirli Deniz Kızı Kolyeleri doğrudan Envanter (E) > Özel sekmesinde hazırdır.',
    steps: [
      { label: 'Envanterden (E) Turkuaz, Pembe, Mor veya Altın Sihirli Deniz Kızı Kolyesini tak.', itemId: BLOCKS.MERMAID_NECKLACE },
      { label: 'Batıdaki derin okyanusa dal → Bacakların renkli 3 eklemli deniz kızı kuyruğuna dönüşür!', itemId: BLOCKS.SEA_LANTERN },
      { label: 'Renkli mercan resiflerini, dost yunusları ve su altındaki eski Batık Gemi sandıklarını keşfet; karaya çıkınca normal bacakların geri gelir.', itemId: BLOCKS.CORAL_RED },
    ],
  },
  {
    id: 'camera-and-frame',
    category: 'Define & Yenilikler',
    title: 'Şipşak Fotoğraf Makinesi ve Resim Çerçevesi',
    blockId: BLOCKS.CAMERA,
    iconType: 'camera',
    keywords: ['fotoğraf', 'kamera', 'makine', 'çerçeve', 'duvar', 'resim', 'polaroid'],
    summary:
      'Fotoğraf Makinesi: Eline al ve düğmeye bas! Çektiğin resmi evindeki duvara astığın Resim Çerçevesine koyabilirsin.',
    whereToFind: 'Envanterinde "Eşyalar" bölümünde Fotoğraf Makinesi ve Resim Çerçevesi hazır bekler.',
    steps: [
      { label: 'Fotoğraf Makinesini eline al ve "Fotoğraf Çek" düğmesine bas → Çıt diye fotoğraf çekilir!', itemId: BLOCKS.CAMERA },
      { label: 'Evinin duvarına bir Resim Çerçevesi koy.', itemId: BLOCKS.PICTURE_FRAME },
      { label: 'Çerçeveye dokun ve çektiğin en güzel fotoğrafı seçip duvara as!', iconType: 'camera' },
    ],
  },
  {
    id: 'painting-easel',
    category: 'Define & Yenilikler',
    title: 'Resim Şövalesi (Parmağınla Gerçek Resim Çiz!)',
    blockId: BLOCKS.EASEL,
    iconType: 'palette',
    keywords: ['şövale', 'tuval', 'resim', 'boyama', 'çizim', 'fırça'],
    summary:
      'Resim Şövalesini yere koyup dokunduğunda boyama ekranı açılır. Parmağınla istediğin resmi çizip "Kaydet" dediğinde tablon şövalenin üstünde görünür!',
    whereToFind: 'Envanterinde "Ev Eşyaları" bölümünden Resim Şövalesi alabilirsin.',
    steps: [
      { label: 'Resim Şövalesini odana ya da bahçene koy.', itemId: BLOCKS.EASEL },
      { label: 'Şövaleye dokun → Renkleri ve kalem kalınlığını seçip parmağınla resim çiz!', iconType: 'palette' },
      { label: '"Kaydet" tuşuna bas → Çizimin 3D tabloda hep kalsın, arkadaşların da görsün!', iconType: 'sparkles' },
    ],
  },
  {
    id: 'piano-note-tiles',
    category: 'Define & Yenilikler',
    title: 'Müzikli Zıplama Taşları (Piyano Yolu)',
    blockId: BLOCKS.NOTE_DO,
    iconType: 'music',
    keywords: ['piyano', 'müzik', 'nota', 'do re mi', 'zıplama taşı', 'şarkı'],
    summary:
      'Do, Re, Mi, Fa, Sol, La, Si renkli taşlarını yan yana yere diz! Üstlerinde yürüdüğünde veya zıpladığında taşlar parlar ve gerçek piyano sesi çalar!',
    whereToFind: 'Envanter > "Müzik & Eğlence" veya "Tümü" içinde 7 renkli nota taşını bulabilirsin.',
    steps: [
      { label: 'Do, Re, Mi, Fa, Sol, La, Si taşlarını bahçeye yan yana yerleştir.', itemId: BLOCKS.NOTE_DO },
      { label: 'Üzerlerinden koşarak geç ya da zıpla!', itemId: BLOCKS.NOTE_SOL },
      { label: 'Her adımında kendi şarkını çal, taşlar ışıkla parlasın!', iconType: 'music' },
    ],
  },
  {
    id: 'rival-bots-guide',
    category: 'Define & Yenilikler',
    title: '3 Yapay Zeka Arkadaş: Pelin, Mert ve Can (P / M / C Sohbet)',
    blockId: BLOCKS.DIAMOND_ITEM,
    iconType: 'crown',
    keywords: ['rakip', 'bot', 'mert', 'pelin', 'can', 'düello', 'ev', 'sohbet', 'yarış', 'p', 'm', 'c', 'çevrimdışı'],
    summary:
      'Pelin senin en iyi dostun ve yardımcındır; Mert ve Can ise rekabetçi komşularındır! Tıpkı gerçek oyuncular gibi oyuna girip çıkarlar. Çevrimdışı olduklarında evlerinin kapısında mavi "Çevrimdışı Korumada" kalkanı görünür.',
    whereToFind: 'Evinin 30-45 blok çevresinde gerçek 3D evleri vardır ve haritada görünürler. Sohbette P, M veya C yazarak seslenebilirsin!',
    steps: [
      { label: 'Sohbette başına büyük harfle P, M veya C koy (Örn: "P yanıma gel", "P odun topla", "P evi koru", "M yarışalım") → İsimleri yeşil yanar!', iconType: 'gamepad' },
      { label: 'Mert veya Can açık unuttuğun kapıdan eşya alıp kendi evindeki sandığa koyarsa, çevrimiçiyken evine gidip sandıktan geri alabilirsin!', itemId: BLOCKS.CHEST },
      { label: 'Maden veya Define Haritası yarışında gerçekten hızla yarışırlar; geç kalırsan hazineyi senden önce kapabilirler!', itemId: BLOCKS.TREASURE_MAP },
    ],
  },
  {
    id: 'home-defense-guide',
    category: 'Define & Yenilikler',
    title: 'Evini Koru: Kapı Kilidi, Kilitli Sandık & Hırsız Alarmı',
    blockId: BLOCKS.LOCKED_CHEST,
    iconType: 'chest',
    keywords: ['kilit', 'kapı kilitle', 'kilitli sandık', 'hırsız alarmı', 'alarm', 'koruma', 'güvenlik'],
    summary:
      'Evinin güvenliği için 3 özel eşya kullanabilirsin! Kapını kilitleyebilir, eşyalarını sadece senin açabildiğin Kilitli Sandığa koyabilir ve kapı yanına Hırsız Alarmı Zili asabilirsin.',
    whereToFind: 'Çantanda 1 Kilitli Sandık ve 1 Alarm Zili hazır gelir; daha fazlasını Ev Eşyaları veya Üretimden yapabilirsin.',
    steps: [
      { label: 'Evinin kapısına bak ve "Kapıyı Kilitle" düğmesine bas → Kimse kapını açamaz!', itemId: BLOCKS.DOOR_CLOSED },
      { label: 'Değerli eşyalarını Kilitli Sandığa koy → Yalnızca sahibi açabilir ve kırabilir.', itemId: BLOCKS.LOCKED_CHEST },
      { label: 'Kapının yanına Hırsız Alarmı Zili yerleştir → Mert veya Can yaklaşırsa alarm çalar ve sohbette kırmızı uyarı çıkar!', itemId: BLOCKS.ALARM_BELL },
    ],
  },
  {
    id: 'mods-for-kids',
    category: 'Define & Yenilikler',
    title: 'Modlar: Unicorn, Uzay Roketi, Süper Araçlar & Dinozorlar',
    blockId: BLOCKS.SPACE_ROCKET_ITEM,
    iconType: 'sparkles',
    keywords: ['mod', 'modlar', 'unicorn', 'roket', 'uzay', 'dinozor', 'araba'],
    summary:
      'Üstteki "Modlar" düğmesine basarak dünyana sihirli paketler ekleyebilirsin! Tek tıkla Unicorn, Uzay Roketi, Yarış Arabası, Şato eşyaları veya Dinozorlar gelir.',
    whereToFind: 'Ekranın üst kısmındaki mor "Modlar" düğmesinin içinde.',
    steps: [
      { label: 'Üstteki "Modlar" düğmesine bas ve istediğin modun anahtarını aç.', iconType: 'sparkles' },
      { label: 'Yeni gelen eşyalar (Roket, Araba, Kask, İksir) çantana hemen eklenir.', itemId: BLOCKS.SPACE_ROCKET_ITEM },
      { label: 'İstemediğin modu aynı yerden istediğin zaman kapatabilirsin!', iconType: 'gamepad' },
    ],
  },

  // ===================== MADENLER & ALETLER =====================
  {
    id: 'pickaxe-progression',
    category: 'Madenler & Aletler',
    title: 'Kazma Aşamaları (Tahta → Taş → Demir → Elmas)',
    blockId: BLOCKS.PICKAXE_IRON,
    iconType: 'pickaxe',
    keywords: ['kazma', 'elmas kazma', 'demir kazma', 'taş kazma', 'tahta kazma', 'maden kırma', 'alet'],
    summary:
      'Her maden daha güçlü bir kazma ister! Tahta Kazma ile Taş ve Kömür; Taş Kazma ile Demir; Demir Kazma ile Altın, Zümrüt ve Elmas kırabilirsin.',
    whereToFind: 'Başlangıçta Tahta Kazma elindedir. Envanter (E) > Üretim sekmesinden üst kazmaları üretebilirsin.',
    steps: [
      { label: 'Tahta Kazma → Taş & Kömür kır', itemId: BLOCKS.PICKAXE_WOOD },
      { label: '3 Taş + 2 Tahta → Taş Kazma (Demir kırar)', itemId: BLOCKS.PICKAXE_STONE },
      { label: '3 Demir Külçe + 2 Tahta → Demir Kazma (Altın, Zümrüt & Elmas kırar)', itemId: BLOCKS.PICKAXE_IRON },
      { label: '3 Elmas + 2 Tahta → Elmas Kazma (En hızlı)', itemId: BLOCKS.PICKAXE_DIAMOND },
    ],
    craftRecipeId: 'pickaxe_stone',
  },
  {
    id: 'coal-ore',
    category: 'Madenler & Aletler',
    title: 'Kömür Ne İşe Yarar?',
    blockId: BLOCKS.COAL_ORE,
    iconType: 'flame',
    keywords: ['kömür', 'komur', 'yakıt', 'fırın yakıtı', 'ne işe yarar'],
    summary:
      'Kömür, Fırın içinde yemek pişirmek ve Demir/Altın cevherlerini eritmek için en uzun süre yanan yakıttır.',
    whereToFind: 'Yüzey kayalıklarında ve mağaralarda bulunur. Tahta Kazma ile kırılır.',
    steps: [
      { label: 'Tahta Kazma ile Kömür bloğunu kır', itemId: BLOCKS.PICKAXE_WOOD },
      { label: 'Fırına tıkla → Alt göze (Yakıt) Kömür koy', itemId: BLOCKS.OVEN },
      { label: 'Üst göze Çiğ Et / Demir Cevheri koy ve pişir!', itemId: BLOCKS.COOKED_MEAT },
    ],
  },
  {
    id: 'iron-ore-ingot',
    category: 'Madenler & Aletler',
    title: 'Demir Cevheri & Demir Külçe',
    blockId: BLOCKS.IRON_INGOT,
    iconType: 'pickaxe',
    keywords: ['demir', 'demir cevheri', 'demir külçe', 'demir kazma', 'eritme', 'kova'],
    summary:
      'Demir Külçe; Demir Kazma, Boş Kova ve Demir Kılıç üretmek için şarttır. Altın, Zümrüt ve Elmas madeni için Demir Kazma gerekir.',
    whereToFind: 'Derin mağaralarda, Zengin Maden Mağarasında (58, -56) ve kuzeydoğu falezlerin iç kısımlarında bulunur. Taş Kazma ile kırılır.',
    steps: [
      { label: 'Taş Kazma üret ve derinlerde Demir Cevheri kır', itemId: BLOCKS.IRON_ORE },
      { label: 'Fırının üst gözüne Demir Cevheri, alt gözüne Kömür/Odun koy', itemId: BLOCKS.OVEN },
      { label: 'Demir Külçe elde et → Demir Kazma & Kova üret!', itemId: BLOCKS.IRON_INGOT },
    ],
    craftRecipeId: 'pickaxe_iron',
  },
  {
    id: 'emerald-ore-drops',
    category: 'Madenler & Aletler',
    title: 'Zümrüt, Altın, Elmas & Fiziksel Cevher Düşmesi',
    blockId: BLOCKS.EMERALD_ORE,
    iconType: 'gem',
    keywords: ['zümrüt', 'elmas', 'altın', 'cevher', 'düşme', 'ekstra ödül', 'meydan okuma', 'anahtar'],
    summary:
      'Zümrüt, Altın ve Elmas cevherleri kırıldığında yere parlayan 3D cevher parçaları düşer! Yaklaşarak toplayabilir ve istersen Ekstra Ödül Meydan Okuması ile 2 kat cevher + Nadir Sandık Anahtarı kazanabilirsin.',
    whereToFind: 'Derin maden mağaralarında (y ≤ 18) ve Zengin Maden Mağarasının dip katlarında bulunur. Demir veya Elmas Kazma gerekir.',
    steps: [
      { label: 'Demir Kazma ile Zümrüt, Altın veya Elmas Cevherini kır', itemId: BLOCKS.EMERALD_ORE },
      { label: 'Yere düşen parlayan 3D cevhere yürüyüp topla', itemId: BLOCKS.EMERALD },
      { label: 'Ekstra Meydan Okumayı kabul edip çöz → +2 Ekstra Cevher & +1 Sandık Anahtarı!', itemId: BLOCKS.TREASURE_KEY },
    ],
    craftRecipeId: 'pickaxe_diamond',
  },
  {
    id: 'mine-safety-ladder',
    category: 'Madenler & Aletler',
    title: 'Merdiven, Kaygan Mağara Taşı & Maden Güvenliği',
    blockId: BLOCKS.LADDER,
    iconType: 'ladder',
    keywords: ['merdiven', 'kaygan', 'uçurum', 'düşme', 'mağara', 'kuyu', 'güvenlik'],
    summary:
      'Derin mağaralarda uçurumlar, maden kuyuları ve ıslak Kaygan Mağara Taşları vardır! Yüksekten düşersen canın azalır; duvarlara Merdiven yerleştirerek güvenle inip çıkabilirsin.',
    whereToFind: 'Başlangıçta çantanda 6 Merdiven bulunur. Ayrıca Üretim sekmesinden 3 Tahta ile 4 Merdiven yapabilirsin.',
    steps: [
      { label: '3 Tahta → Üretimde 4 Merdiven üret', itemId: BLOCKS.LADDER },
      { label: 'Mağara kuyusu duvarına veya kaygan basamak yanına Merdiven koy', itemId: BLOCKS.SLIPPERY_STONE },
      { label: 'Merdivene yaklaş → İleri/Zıpla ile güvenle tırman veya yavaşça in!', iconType: 'ladder' },
    ],
    craftRecipeId: 'ladder',
  },
  {
    id: 'planks-wood',
    category: 'Madenler & Aletler',
    title: 'Tahta & Odun Üretimi',
    blockId: BLOCKS.PLANKS,
    iconType: 'tree',
    keywords: ['odun', 'tahta', 'ağaç', 'meşe', 'huş', 'üretim'],
    summary:
      'Ormandaki ağaçlardan Meşe veya Huş Odunu kesip Üretim sekmesinden 4 Tahta elde edebilirsin. Tüm kazma, merdiven, olta ve ev yapımında kullanılır.',
    whereToFind: 'Ormanlardaki ağaç gövdelerini kırarak toplanır.',
    steps: [
      { label: 'Ağaç gövdesini kır → +1 Meşe Odunu', itemId: BLOCKS.WOOD },
      { label: 'Envanter (E) > Üretim → 1 Odun = 4 Tahta', itemId: BLOCKS.PLANKS },
    ],
    craftRecipeId: 'planks_oak',
  },

  // ===================== YEMEK & FIRIN =====================
  {
    id: 'cooked-meat',
    category: 'Yemek & Fırın',
    title: 'Et Nasıl Yapılır? (Pişmiş Et / Biftek)',
    blockId: BLOCKS.COOKED_MEAT,
    iconType: 'utensils',
    keywords: ['et', 'et nasıl yapılır', 'çiğ et', 'pişmiş et', 'biftek', 'yemek', 'fırın'],
    summary:
      'Çiğ Et doğrudan yenirse çok az (+4) can verir. Fırında pişirildiğinde (+42 Can, +55 Enerji) süper doyurucu biftek olur!',
    whereToFind: 'Çayırlardaki İnek, Koyun veya Domuzdan Çiğ Et elde edilir.',
    steps: [
      { label: 'Çayırdaki İnek, Koyun veya Domuzdan Çiğ Et al', itemId: BLOCKS.RAW_MEAT },
      { label: 'Evdeki Fırına tıkla → Üst göze Çiğ Et koy', itemId: BLOCKS.OVEN },
      { label: 'Alt göze Kömür veya Odun koy → Pişmiş Et hazır!', itemId: BLOCKS.COOKED_MEAT },
    ],
  },
  {
    id: 'cooked-chicken',
    category: 'Yemek & Fırın',
    title: 'Tavuk Nasıl Pişirilir?',
    blockId: BLOCKS.COOKED_CHICKEN,
    iconType: 'utensils',
    keywords: ['tavuk', 'çiğ tavuk', 'pişmiş tavuk', 'et', 'fırın'],
    summary:
      'Çiğ Tavuğu Fırında Kömür veya Odun ile pişirdiğinde yüksek enerjili Pişmiş Tavuk elde edersin.',
    whereToFind: 'Köy ve çiftlik çevresindeki Tavuklardan elde edilir.',
    steps: [
      { label: 'Tavuktan Çiğ Tavuk elde et', itemId: BLOCKS.RAW_CHICKEN },
      { label: 'Fırının üst gözüne koy, alt gözüne Kömür/Odun ekle', itemId: BLOCKS.OVEN },
      { label: 'Pişmiş Tavuk al (+34 Can, +45 Enerji)', itemId: BLOCKS.COOKED_CHICKEN },
    ],
  },
  {
    id: 'cooked-fish',
    category: 'Yemek & Fırın',
    title: 'Balık Tutma & Balık Pişirme',
    blockId: BLOCKS.COOKED_FISH,
    iconType: 'fish',
    keywords: ['balık', 'balik', 'olta', 'çiğ balık', 'pişmiş balık', 'deniz', 'nasıl tutulur'],
    summary:
      'Envanterden Olta üretip denize veya göle atarak Çiğ Balık tutabilir, ardından Fırında lezzetli Pişmiş Balığa dönüştürebilirsin.',
    whereToFind: 'Deniz ve göl sularında yüzen renkli balıkların olduğu sulara Olta atılır.',
    steps: [
      { label: 'Üretimden Olta yap (2 Meşe Odunu + 1 Tahta)', itemId: BLOCKS.FISHING_ROD },
      { label: 'Oltayı eline al → Suya bak ve Koy/Tıkla → +1 Çiğ Balık', itemId: BLOCKS.RAW_FISH },
      { label: 'Fırında Kömür/Odun ile pişir → Pişmiş Balık!', itemId: BLOCKS.COOKED_FISH },
    ],
    craftRecipeId: 'fishing_rod',
  },
  {
    id: 'bread-recipe',
    category: 'Yemek & Fırın',
    title: 'Ekmek Nasıl Yapılır?',
    blockId: BLOCKS.BREAD,
    iconType: 'utensils',
    keywords: ['ekmek', 'ekmek nasıl yapılır', 'buğday', 'yemek', 'üretim'],
    summary:
      'Tarlada yetiştirdiğin olgun Buğdaylardan 3 tane toplayıp Üretim sekmesinde taze Ekmek yapabilirsin.',
    whereToFind: 'Envanter > Üretim sekmesinde veya Köydeki Çiftçi/Tüccar takasında bulunur.',
    steps: [
      { label: 'Tarladan olgunlaşmış sarı Buğday hasat et (3 adet)', itemId: BLOCKS.WHEAT_ITEM },
      { label: 'Envanter (E) > Üretim sekmesine gir', iconType: 'backpack' },
      { label: '3 Buğday → 1 Taze Ekmek (+24 Can, +34 Enerji)', itemId: BLOCKS.BREAD },
    ],
    craftRecipeId: 'bread',
  },
  {
    id: 'milk-cheese',
    category: 'Yemek & Fırın',
    title: 'Süt & Peynir Nasıl Yapılır?',
    blockId: BLOCKS.MILK,
    iconType: 'milk',
    keywords: ['süt', 'sut', 'peynir', 'kova', 'inek', 'nasıl alınır'],
    summary:
      'Demir Külçeden Boş Kova üretip İneğe dokunduğunda taze Süt alırsın! 2 Sütü Üretimde birleştirip Peynir yapabilirsin.',
    whereToFind: 'Çayırlardaki İneklerden Boş Kova ile sağılır.',
    steps: [
      { label: '3 Demir Külçe ile Boş Kova üret', itemId: BLOCKS.BUCKET },
      { label: 'Kovayı eline al ve İneğe tıkla → +1 Taze Süt!', itemId: BLOCKS.MILK },
      { label: '2 Süt → Üretimde 1 Peynir yap', itemId: BLOCKS.CHEESE },
    ],
    craftRecipeId: 'bucket',
  },

  // ===================== TARIM & BİTKİLER =====================
  {
    id: 'farming-guide',
    category: 'Tarım & Bitkiler',
    title: 'Tarla Sürme & Tohum Ekme',
    blockId: BLOCKS.HOE_WOOD,
    iconType: 'wheat',
    keywords: ['tarım', 'tarla', 'çapa', 'tohum', 'buğday', 'havuç', 'patates', 'ekme'],
    summary:
      'Çapa ile çimen veya toprağa dokunarak tarla toprağı hazırla, ardından Buğday Tohumu, Havuç veya Patates ek!',
    whereToFind: 'Başlangıçta elinde Tahta Çapa ve 6 Buğday Tohumu vardır. Sahil Köyü çiftliğinde de sulu tarlalar bulabilirsin.',
    steps: [
      { label: 'Tahta Çapa seç → Çimen/Toprağa tıkla (Tarla Toprağı olur)', itemId: BLOCKS.FARMLAND },
      { label: 'Suya yakınsa Nemli Tarla Toprağı olur ve daha hızlı büyür!', itemId: BLOCKS.FARMLAND_WET },
      { label: 'Buğday Tohumu / Havuç / Patates seç ve toprağa ek', itemId: BLOCKS.SEEDS_WHEAT },
    ],
  },
  {
    id: 'crop-growth',
    category: 'Tarım & Bitkiler',
    title: 'Bitkilerin Büyüme Süresi & Hasat',
    blockId: BLOCKS.WHEAT_3,
    iconType: 'sprout',
    keywords: ['büyüme', 'hasat', 'olgun', 'filiz', 'süre', 'nemli toprak', 'su'],
    summary:
      'Bitkiler 4 aşamada gerçekçi olarak (~1.5 - 2 oyun günü içinde) büyür. Suya yakın nemli toprakta daha hızlı olgunlaşır!',
    whereToFind: 'Sahil Köyü çiftliğinde ve kendi sürdüğün tarlalarda.',
    steps: [
      { label: '1-3. aşamada (yeşil filizken) kırarsan ürün vermez, sadece tohum düşer', itemId: BLOCKS.WHEAT_1 },
      { label: 'Tamamen sarı/turuncu olunca (4. aşama) hasat et!', itemId: BLOCKS.WHEAT_3 },
      { label: 'Olgun hasatta Sihirli Anahtar açılır ve +2 ürün kazanırsın', itemId: BLOCKS.WHEAT_ITEM },
    ],
  },

  // ===================== HAYVANLAR =====================
  {
    id: 'cow-sheep-pig',
    category: 'Hayvanlar',
    title: 'İnek, Koyun ve Domuz İle Etkileşim',
    blockId: BLOCKS.WHEAT_ITEM,
    iconType: 'heart',
    keywords: ['inek', 'koyun', 'domuz', 'hayvan', 'sev', 'kalp', 'takip', 'besle', 'süt'],
    summary:
      'Elinde Buğday (İnek/Koyun) veya Havuç/Patates (Domuz) varken dokunursan kalpler çıkarır ve seni takip eder!',
    whereToFind: 'Başlangıç evinin çevresindeki çayırlarda ve Sahil Köyü etrafında dolaşırlar.',
    steps: [
      { label: 'İnek veya Koyuna Buğday ile dokun → Kalp çıkar & takip eder', itemId: BLOCKS.WHEAT_ITEM },
      { label: 'İneğe Boş Kova ile dokun → Süt sağ', itemId: BLOCKS.BUCKET },
      { label: 'Domuza Havuç veya Patates ile dokun → Kalp çıkar', itemId: BLOCKS.CARROT_ITEM },
    ],
  },
  {
    id: 'chicken-eggs',
    category: 'Hayvanlar',
    title: 'Tavuklar & Yumurta Toplama',
    blockId: BLOCKS.EGG,
    iconType: 'egg',
    keywords: ['tavuk', 'yumurta', 'tohum', 'besle'],
    summary:
      'Tavuklar çayırlarda gezerken zamanla yere taze Yumurta bırakır. Üzerinden yürüyerek veya dokunarak toplayabilirsin!',
    whereToFind: 'Çiftlik ve köy çevresindeki çayırlarda bulunur.',
    steps: [
      { label: 'Tavuğa Buğday Tohumu verirsen kalp çıkarıp seni takip eder', itemId: BLOCKS.SEEDS_WHEAT },
      { label: 'Yerde parlayan Yumurtanın yanına yürü veya tıkla → +1 Yumurta', itemId: BLOCKS.EGG },
    ],
  },
  {
    id: 'ocean-fish',
    category: 'Hayvanlar',
    title: 'Denizde Yüzen Balıklar',
    blockId: BLOCKS.RAW_FISH,
    iconType: 'fish',
    keywords: ['balık', 'deniz', 'göl', 'olta', 'su', 'yüzen'],
    summary:
      'Deniz ve göl sularının altında renkli 3D balıklar yüzer. Olta ile suya dokunup taze balık yakalayabilirsin.',
    whereToFind: 'Sahil kenarındaki denizlerde ve büyük göllerde.',
    steps: [
      { label: 'Üretim sekmesinden Olta yap', itemId: BLOCKS.FISHING_ROD },
      { label: 'Suya bakıp tıkla (Koy) → Sıçrama sesiyle +1 Çiğ Balık tut!', itemId: BLOCKS.RAW_FISH },
    ],
    craftRecipeId: 'fishing_rod',
  },
  {
    id: 'mod-pets-unicorn',
    category: 'Hayvanlar',
    title: 'Evcil Dostlar Modu (Kedi, Köpek & Binilebilir Unicorn)',
    iconType: 'heart',
    keywords: ['mod', 'modlar', 'evcil', 'kedi', 'köpek', 'unicorn', 'binmek'],
    summary:
      'Mod Yöneticisinden "Evcil Dostlar Modu" açıldığında evinin yakınında Yavru Kedi, Yavru Köpek ve üzerine binip hızlı koşabileceğin Gökkuşağı Unicorn belirir!',
    whereToFind: 'Üst HUD veya Ana Menü > Modlar butonundan açılır. Hayvanlar evinin çevresinde dolaşır.',
    steps: [
      { label: 'Mod Yöneticisinden "Evcil Dostlar Modu"nu aktif et', iconType: 'sparkles' },
      { label: 'Yavru Kedi ve Köpeğe dokununca kalpler çıkar ve seni takip eder', iconType: 'heart' },
      { label: 'Unicornun yanına gel → "Unicorna Bin" butonuna bas ve hızlıca gez!', iconType: 'gamepad' },
    ],
  },
  {
    id: 'mod-dinosaurs',
    category: 'Hayvanlar',
    title: 'Sevimli Dinozorlar Modu (Brachiosaurus & Triceratops)',
    iconType: 'footprints',
    keywords: ['dinozor', 'dinosaurs', 'brachiosaurus', 'triceratops', 'mod', 'modlar'],
    summary:
      'Sevimli Dinozorlar Modu aktif edildiğinde uzak ormanlarda ve adalarda barışçıl uzun boyunlu Brachiosaurus ve Triceratops yavruları gezer.',
    whereToFind: 'Mod Yöneticisinden "Sevimli Dinozorlar Modu" açıldığında ormanlarda ve Mercan Adasında görünür.',
    steps: [
      { label: 'Mod Yöneticisinden "Sevimli Dinozorlar Modu"nu aç', iconType: 'footprints' },
      { label: 'Ormanlara veya deniz ötesindeki adalara keşfe çık', iconType: 'tree' },
      { label: 'Barışçıl dinozorlara dokununca neşeyle zıplar ve kalp çıkarır', iconType: 'heart' },
    ],
  },

  // ===================== EŞYALAR & KONTROLLER =====================
  {
    id: 'mod-kuromi-magic',
    category: 'Eşyalar & Kontroller',
    title: 'Kuromi Dekor & Sihirli İksirler Modu',
    blockId: BLOCKS.JUMP_POTION,
    iconType: 'wand',
    keywords: ['mod', 'modlar', 'kuromi', 'iksir', 'zıplama', 'hız', 'ışınlanma', 'müzik kutusu', 'yıldız lamba'],
    summary:
      'Kuromi & Rüya Dekor Modu evine Kalpli Yatak, Neon Yıldız Lamba, Dev Peluş, Pasta Standı ve Müzik Kutusu ekler. Sihirli Eşyalar Modu ise Zıplama İksiri, Hız İksiri ve Eve Işınlanma Taşı verir!',
    whereToFind: 'Mod Yöneticisinden modları açtığında eşyalar anında Envanterine ve Ev Eşyaları / Tarım & Aletler sekmelerine gelir.',
    steps: [
      { label: 'Kuromi Dekor eşyalarını evine yerleştir (Müzik Kutusu melodi çalar!)', itemId: BLOCKS.MUSIC_BOX },
      { label: 'Zıplama İksiri veya Hız İksirini seç → "Kullan" veya sağ tıkla iç (45 sn güç!)', itemId: BLOCKS.JUMP_POTION },
      { label: 'Eve Işınlanma Taşına tıkla → Anında başlangıç evine ışınlan!', itemId: BLOCKS.HOME_TELEPORT_STONE },
    ],
  },
  {
    id: 'treasure-chest-rules',
    category: 'Eşyalar & Kontroller',
    title: 'Hazine Sandıkları & Kendi Depolama Sandığın',
    blockId: BLOCKS.CHEST,
    iconType: 'chest',
    keywords: ['sandık', 'hazine', 'anahtar', 'depolama', 'yağma', 'yenilenme'],
    summary:
      'Dünyadaki hazine sandıkları açıldıktan sonra "Boş / Açılmış" olur ve 24 saat (veya 3 oyun günü) sonra yenilenir. Yenilenen sandıklar günlük görevler veya Nadir Sandık Anahtarı ile açılır!',
    whereToFind: 'Köyde, mağara diplerinde, Orman Tapınağında ve Mercan Adasında bulunur. Kendi koyduğun sandıklar boş depolama alanıdır.',
    steps: [
      { label: 'Dünya Hazine Sandığına tıkla → Ödülleri al (sandık boşalır)', itemId: BLOCKS.CHEST },
      { label: 'Yenilenince günlük görevleri tamamla veya Nadir Sandık Anahtarı kullan', itemId: BLOCKS.TREASURE_KEY },
      { label: 'Kendi koyduğun sandığa çantandaki eşyaları güvenle saklayabilirsin', itemId: BLOCKS.CHEST },
    ],
  },
  {
    id: 'character-studio-guide',
    category: 'Eşyalar & Kontroller',
    title: '3D Karakter Tasarım Stüdyosu (Kuromi & Kostümler)',
    iconType: 'crown',
    keywords: ['karakter', 'stüdyo', 'kuromi', 'taç', 'kanat', 'saç', 'elbise', '3d'],
    summary:
      'Ana Menü > Karakter Özelleştir sekmesinden veya Gardırop içinden açılan 3D Stüdyo ile karakterini 360° döndürüp tasarlayabilirsin!',
    whereToFind: 'Ana Menü > Karakter Özelleştir veya evdeki Gardırop bloğu içinde.',
    steps: [
      { label: 'Kuromi Soytarı Başlığı, Kedi/Tavşan Kulakları veya Prenses Tacı seç', iconType: 'crown' },
      { label: 'Yıldızlı/Kalpli gözler, allık, katlı elbise ve kanatları dene', iconType: 'heart' },
      { label: '3D önizlemeyi parmağınla veya fare ile 360° çevirip kaydet!', iconType: 'gamepad' },
    ],
  },
  {
    id: 'furnace-usage',
    category: 'Eşyalar & Kontroller',
    title: 'Fırın Nasıl Kullanılır?',
    blockId: BLOCKS.OVEN,
    iconType: 'flame',
    keywords: ['fırın', 'firin', 'pişirme', 'eritme', 'yakıt', 'kömür'],
    summary:
      'Fırın; çiğ et, tavuk, balık, patates pişirir ve Demir/Altın cevherini külçeye eritir.',
    whereToFind: 'Başlangıç evinin mutfağında hazırdır veya Ev Eşyaları envanterinden koyabilirsin.',
    steps: [
      { label: 'Fırına tıkla/dokun', itemId: BLOCKS.OVEN },
      { label: 'Üst göze: Çiğ Et / Tavuk / Balık / Patates / Demir Cevheri', itemId: BLOCKS.IRON_ORE },
      { label: 'Alt göze: Kömür veya Odun ekle ve Hazır Ürün gözünden al!', itemId: BLOCKS.COAL_ORE },
    ],
  },
  {
    id: 'controls-tips',
    category: 'Eşyalar & Kontroller',
    title: 'Oyun Kontrolleri, Çok Oyunculu Dron & Köylü Takası',
    blockId: BLOCKS.DRONE_ITEM,
    iconType: 'gamepad',
    keywords: ['kontrol', 'yürüme', 'kırma', 'koyma', 'dron', 'drone', 'köylü', 'takas', 'kamera', 'tv', 'ses'],
    summary:
      'WASD / Joystick ile yürü, tek tıkla blok koy veya etkileş, basılı tutarak kır. Dronu havalandırdığında aynı odadaki arkadaşların dronu gökyüzünde 3D olarak canlı görür!',
    whereToFind: 'Üst menüde Dron, Kamera, Harita, Modlar, Günlük Hedef ve Kılavuz düğmeleri bulunur.',
    steps: [
      { label: 'Basılı tut (0.6s+) → Blok kır / maden kaz', iconType: 'pickaxe' },
      { label: 'Dronu havalandır → Gökyüzünde uç ve arkadaşların da seni izlesin', itemId: BLOCKS.DRONE_ITEM },
      { label: 'Köylüye yaklaş (F) → Zümrüt & eşya takası yap', itemId: BLOCKS.EMERALD },
    ],
  },
];

export function normalizeTr(input: string): string {
  return input
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[?!.,'":;()\-_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'nasil',
  'yapilir',
  'ne',
  'ise',
  'yarar',
  'nereden',
  'bulunur',
  'nerede',
  'ile',
  'icin',
  've',
  'nedir',
  'hangi',
  'kac',
]);

export function searchGuideEntries(
  query: string,
  category: GuideCategory
): GuideEntry[] {
  const pool =
    category === 'Tümü'
      ? GUIDE_ENTRIES
      : GUIDE_ENTRIES.filter((e) => e.category === category);

  const norm = normalizeTr(query);
  if (!norm) return pool;

  const tokens = norm
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  if (tokens.length === 0) {
    return pool.filter((entry) => {
      const hay = normalizeTr(
        [entry.title, entry.summary, entry.whereToFind, ...entry.keywords].join(' ')
      );
      return hay.includes(norm);
    });
  }

  const scored = pool
    .map((entry) => {
      const titleNorm = normalizeTr(entry.title);
      const kwNorm = normalizeTr(entry.keywords.join(' '));
      const bodyNorm = normalizeTr(
        [entry.summary, entry.whereToFind, ...entry.steps.map((s) => s.label)].join(' ')
      );
      let score = 0;
      for (const tok of tokens) {
        if (titleNorm.includes(tok)) score += 6;
        if (kwNorm.includes(tok)) score += 4;
        if (bodyNorm.includes(tok)) score += 2;
      }
      if (titleNorm.includes(norm) || kwNorm.includes(norm)) score += 8;
      return { entry, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.entry);
}
