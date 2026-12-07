// 国と朝食のデータ（写真は Wikimedia Commons より）
const COUNTRIES = [
    { code: "jp", name: "日本", dish: "旅館の和朝食", desc: "ごはん・味噌汁・焼き魚・納豆・小鉢。一汁三菜でバランス抜群の朝ごはん。", file: "AzumaRyokan Breakfast 2.JPG" },
    { code: "gb", name: "イギリス", dish: "フル・イングリッシュ・ブレックファスト", desc: "目玉焼き、ベーコン、ソーセージ、ベイクドビーンズ、焼きトマト。ボリューム満点。", file: "Full_English_breakfast_(cropped).jpg" },
    { code: "fr", name: "フランス", dish: "クロワッサン", desc: "バターたっぷりのサクサク生地。カフェオレと一緒にパリの朝を。", file: "Croissant-Petr_Kratochvil.jpg" },
    { code: "tr", name: "トルコ", dish: "カフヴァルトゥ（トルコ式朝食）", desc: "チーズ、オリーブ、トマト、きゅうり、卵、はちみつ…小皿がずらりと並ぶ豪華な朝食。", file: "TurkishBreakfastAtCesme.jpg" },
    { code: "mx", name: "メキシコ", dish: "チラキレス", desc: "揚げたトルティーヤをサルサで煮込み、チーズやクリーム、卵をのせた朝の定番。", file: "Chilaquiles_at_the_Grand_Cantina,_Windsor,_Ontario,_2025-09-01_04.jpg" },
    { code: "cn", name: "中国", dish: "油条（ヨウティアオ）", desc: "揚げパンを豆乳やお粥にひたして食べる、屋台の朝ごはん。", file: "Youtiao.jpg" },
    { code: "vn", name: "ベトナム", dish: "フォー", desc: "牛骨スープに米粉の麺。ハーブとライムをたっぷり絞って朝からすっきり。", file: "Bowl_of_Meatball_pho.jpg" },
    { code: "il", name: "イスラエル", dish: "シャクシュカ", desc: "スパイスの効いたトマトソースで卵を煮込む。パンですくって食べる。", file: "Shakshuka_by_Calliopejen1.jpg" },
    { code: "in", name: "インド", dish: "マサラドーサ", desc: "米と豆の生地を薄く焼き、スパイスで炒めたじゃがいもを包む南インドの朝食。", file: "Masala_Dosa_2023.jpg" },
    { code: "my", name: "マレーシア", dish: "ナシレマ", desc: "ココナッツミルクで炊いたごはんに、辛いサンバル、小魚、卵、ピーナッツ。国民食。", file: "Nasi_Lemak_dengan_Chili_Nasi_Lemak_dan_Sotong_Pedas,_di_Penang_Summer_Restaurant.jpg" },
    { code: "us", name: "アメリカ", dish: "パンケーキ", desc: "ふわふわのパンケーキを重ねて、はちみつやメープルシロップをたっぷり。", file: "Foodiesfeed.com_pouring-honey-on-pancakes-with-walnuts.jpg" },
    { code: "br", name: "ブラジル", dish: "ポン・デ・ケージョ", desc: "キャッサバ粉とチーズのもちもちパン。コーヒーと一緒に。", file: "Cheesebread.jpg" },
    { code: "eg", name: "エジプト", dish: "フール・メダメス", desc: "そら豆をじっくり煮込み、オリーブオイル・レモン・クミンで味付け。パンと一緒に。", file: "Ful_medames_(arabic_meal).jpg" },
    { code: "nl", name: "オランダ", dish: "ハーゲルスラッハ", desc: "バターを塗ったパンにチョコスプレーをどっさり。大人も子どもも大好き。", file: "Hagelslag_chocolate_sprinkles.jpg" },
    { code: "sg", name: "シンガポール", dish: "カヤトースト", desc: "ココナッツと卵のジャム「カヤ」とバターをはさんだトースト。半熟卵を添えて。", file: "Kaya_toast_on_a_plate.jpg" },
    { code: "au", name: "オーストラリア", dish: "アボカドトースト", desc: "カフェ文化の国の定番。つぶしたアボカドをのせたトーストにポーチドエッグ。", file: "Avocado_toast_at_Voyager_Espresso_(33134505776).jpg" }
];
