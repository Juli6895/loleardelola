// =====================================================================
// Tableros de looks (diciembre de 2026, pedido de Juliana): una modelo
// con su outfit a la derecha y, a la izquierda, las prendas con su
// comercio. Tocar una prenda lleva a la tienda a comprarla; cada prenda
// tiene su corazón (avísame si baja, igual que en Promociones) y el
// tablero en general también tiene su me gusta.
//
// Cada tablero se arma a mano: las fotos están en public/tableros/<slug>/
// y los enlaces y precios salen de la tienda. Para agregar otro, se
// agrega aquí y queda en /tablero/<slug>.
// =====================================================================

export type PrendaDelTablero = {
  titulo: string;
  tienda: string;
  dominio: string;
  /** La página de la prenda en la tienda. */
  url: string;
  /** La foto que se ve en el tablero (en public/tableros). */
  foto: string;
  /** La foto de la tienda, para la lista de "Te avisamos si bajan". */
  fotoTienda: string;
  /** El del día que se armó: se muestra solo si no se puede leer el de hoy (app/api/tableros/precios). */
  precioCop: number;
};

export type Tablero = {
  slug: string;
  titulo: string;
  frase: string;
  modelo: { foto: string; alt: string };
  /** Otra foto de la modelo con el mismo outfit (por ejemplo, con el
   *  otro par de zapatos). Va debajo de la primera, a la derecha. */
  modeloExtra?: { foto: string; alt: string };
  prendas: PrendaDelTablero[];
};

export const TABLEROS: Tablero[] = [
  {
    slug: "look-flor-salvaje",
    titulo: "Rosas y leopardo, con tenis o plataformas",
    frase: "Vestido largo de tiras con rosas sobre leopardo: con tenis blancos para el café, o con sandalias de plataforma negras para una tarde tranquila.",
    modelo: { foto: "/tableros/look-flor-salvaje/modelo.jpg", alt: "Modelo con vestido largo de tiras estampado de rosas rosadas sobre fondo de leopardo y tenis blancos con cordones de colores, pidiendo un café" },
    modeloExtra: { foto: "/tableros/look-flor-salvaje/modelo-2.jpg", alt: "La misma modelo con el vestido de rosas y leopardo y sandalias de plataforma negras, leyendo en una terraza" },
    prendas: [
      {
        titulo: "Vestido flor salvaje",
        tienda: "Superlindas",
        dominio: "superlindas.co",
        url: "https://superlindas.co/products/sin-titulo-16sept_12-41-44",
        foto: "/tableros/look-flor-salvaje/vestido.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0744/8690/7139/files/37A9357.jpg?v=1792686079",
        precioCop: 120000,
      },
      {
        titulo: "Tenis Crime London Sneakerina Blossom Glide",
        tienda: "Malva",
        dominio: "co.malvaonline.com",
        url: "https://co.malvaonline.com/products/tenis-crime-london-de-mujer-sneakerina-blossom-glide",
        foto: "/tableros/look-flor-salvaje/tenis.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0550/3293/8662/files/23603AA9WHITE-1.jpg?v=1796225511",
        precioCop: 1000000,
      },
      {
        titulo: "Madeira Flatform Sandals",
        tienda: "Coralina",
        dominio: "coralina.shop",
        url: "https://coralina.shop/products/madeira-flatform-sandals",
        foto: "/tableros/look-flor-salvaje/sandalias.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0695/1197/1034/files/C47202BD-E875-4235-A813-BEC493392961.jpg?v=1783352395",
        precioCop: 150000,
      },
    ],
  },
  {
    slug: "look-palm-grove",
    titulo: "Vestido negro bordado y sandalias con taches",
    frase: "Vestido largo negro con bordado de palmas de colores, aberturas en la cintura y sandalias taupe con taches: para una tarde de calor.",
    modelo: { foto: "/tableros/look-palm-grove/modelo.jpg", alt: "Modelo con vestido largo negro de tiras con bordado de colores en el busto, aberturas en la cintura y sandalias taupe con taches dorados, en una terraza con buganvilias" },
    prendas: [
      {
        titulo: "Palm Grove Owen Long Dress",
        tienda: "Maaji",
        dominio: "maaji.com.co",
        url: "https://maaji.com.co/products/maaji-palm-grove-owen-long-dress",
        foto: "/tableros/look-palm-grove/vestido.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0082/6317/2186/files/PT2530CLD002_1.jpg?v=1773770134",
        precioCop: 188000,
      },
      {
        titulo: "Sandalias Kate Taupe",
        tienda: "Lola Relola",
        dominio: "lolarelola.com",
        url: "https://www.lolarelola.com/products/sandalias-kate",
        foto: "/tableros/look-palm-grove/sandalias.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0933/2863/8323/files/Kate_lateral.jpg?v=1772564707",
        precioCop: 258000,
      },
    ],
  },
  {
    slug: "look-acai",
    titulo: "Enterizo estampado y flats dorados",
    frase: "Enterizo largo de flores azules con abertura en la cintura y flats dorados con lazo: elegante para una noche al aire libre.",
    modelo: { foto: "/tableros/look-acai/modelo.jpg", alt: "Modelo con enterizo largo estampado de flores azules y flats dorados con lazo, en una terraza con luces de noche" },
    prendas: [
      {
        titulo: "Enterizo Açaí",
        tienda: "Pepita Pérez",
        dominio: "pepitaperez.co",
        url: "https://pepitaperez.co/producto/enterizo-acai",
        foto: "/tableros/look-acai/enterizo.jpg",
        fotoTienda: "/tableros/look-acai/enterizo.jpg",
        precioCop: 310000,
      },
      {
        titulo: "Luna Flat",
        tienda: "Maria Gracia",
        dominio: "mariagracia.co",
        url: "https://mariagracia.co/products/flats-luna",
        foto: "/tableros/look-acai/flats.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0740/4214/7137/files/DSC08382_1.jpg?v=1775853355",
        precioCop: 420000,
      },
    ],
  },
  {
    slug: "look-azul-cielo",
    titulo: "Enterizo azul cielo y tenis lila",
    frase: "Enterizo holgado azul cielo con tenis de gamuza lila: cómodo para una tarde en el campo.",
    modelo: { foto: "/tableros/look-azul-cielo/modelo.jpg", alt: "Modelo con enterizo azul cielo y tenis lila, sentada en el pasto con sus dos perros" },
    prendas: [
      {
        titulo: "Enterizo Over Azul Cielo",
        tienda: "La Kapital Indomable",
        dominio: "lakapitalindomable.com.co",
        url: "https://lakapitalindomable.com.co/search?q=enterizo+over+azul+cielo",
        foto: "/tableros/look-azul-cielo/enterizo.jpg",
        fotoTienda: "/tableros/look-azul-cielo/enterizo.jpg",
        precioCop: 72000,
      },
      {
        titulo: "Tenis Veja Campo Mulberry Bold",
        tienda: "Malva · Veja",
        dominio: "malvaonline.com",
        url: "https://co.malvaonline.com/products/tenis-veja-de-mujer-campo-mulberry-bold",
        foto: "/tableros/look-azul-cielo/tenis.jpg",
        fotoTienda: "/tableros/look-azul-cielo/tenis.jpg",
        precioCop: 800000,
      },
    ],
  },
  {
    slug: "look-elodia",
    titulo: "Vestido estampado y taches",
    frase: "Vestido largo estampado azul con sandalias planas de taches: fresco y con actitud para caminar la ciudad.",
    modelo: { foto: "/tableros/look-elodia/modelo.jpg", alt: "Modelo con vestido largo blanco estampado en azul y naranja y sandalias negras con taches, caminando por una calle arborizada con su perro" },
    prendas: [
      {
        titulo: "Vestido Elodia Print Azul",
        tienda: "Nitta Bonita",
        dominio: "nittabonita.com",
        url: "https://nittabonita.com/products/vestido-elodia-print-azul-1",
        foto: "/tableros/look-elodia/vestido.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0802/2769/6922/files/9D7AE50A-0993-4CD8-A6E3-19F36721A770.png?v=1758551099",
        precioCop: 184000,
      },
      {
        titulo: "Sandalias planas en cuero con taches metálicos",
        tienda: "Chevignon",
        dominio: "chevignon.com.co",
        url: "https://www.chevignon.com.co/sandalias-planas-en-cuero-con-taches-metalicos-para-mujer-269g000-neg194007-1/p",
        foto: "/tableros/look-elodia/sandalias.jpg",
        fotoTienda: "/tableros/look-elodia/sandalias.jpg",
        precioCop: 168249,
      },
    ],
  },
  {
    slug: "look-flint",
    titulo: "Suéter negro, aladino y botas",
    frase: "Suéter negro sobre camisa blanca, pantalón aladino café y botas altas con taches: abrigado para el campo.",
    modelo: { foto: "/tableros/look-flint/modelo.jpg", alt: "Modelo con suéter negro sobre camisa blanca, pantalón aladino café y botas negras con taches, frente a una casa campesina con hortensias" },
    prendas: [
      {
        titulo: "The Flint Suéter",
        tienda: "Molgoa",
        dominio: "molgoa.com",
        url: "https://molgoa.com/products/the-element-sueter-copy",
        foto: "/tableros/look-flint/sueter.jpg",
        fotoTienda: "/tableros/look-flint/sueter.jpg",
        precioCop: 179000,
      },
      {
        titulo: "Pantalón tipo aladino Verdandi",
        tienda: "Jeans and Blouses",
        dominio: "jeansandblouses.com",
        url: "https://jeansandblouses.com/products/pantalon-tipo-aladino-verdandi-1",
        foto: "/tableros/look-flint/pantalon.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0600/9166/2494/files/PTJ700536-pantalon-con-body.png?v=1779506883",
        precioCop: 139300,
      },
      {
        titulo: "Botas con correas y taches",
        tienda: "ELA",
        dominio: "ela.com.co",
        url: "https://www.ela.com.co/zapatos/botas",
        foto: "/tableros/look-flint/botas.jpg",
        fotoTienda: "/tableros/look-flint/botas.jpg",
        precioCop: 209230,
      },
    ],
  },
  {
    slug: "look-oliva",
    titulo: "Lila y verde oliva",
    frase: "Camiseta oversize lila, palazzo calado verde oliva y zuecos de gamuza a juego: cómodo para un día en casa.",
    modelo: { foto: "/tableros/look-oliva/modelo.jpg", alt: "Modelo con camiseta lila, pantalón palazzo verde oliva calado y zuecos verdes, leyendo en un sofá junto a su perro" },
    prendas: [
      {
        titulo: "Camisetas Oversize",
        tienda: "Super Lindas",
        dominio: "superlindas.co",
        url: "https://superlindas.co/products/camisetas-oversize",
        foto: "/tableros/look-oliva/camiseta.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0744/8690/7139/files/IMG_2055.jpg?v=1759531289",
        precioCop: 85000,
      },
      {
        titulo: "Pantalón Palazzo Calado en Contraste Verde Oliva",
        tienda: "Bybla",
        dominio: "bybla.com.co",
        url: "https://www.bybla.com.co/products/pantalon-palazzo-calado-en-contraste-verde-oliva",
        foto: "/tableros/look-oliva/pantalon.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0476/8972/8155/files/pantalon-palazzo-calado-en-contraste-verde-oliva-1.jpg?v=1795526264",
        precioCop: 249900,
      },
      {
        titulo: "Zueco Anastacia Oliva",
        tienda: "Kadosh",
        dominio: "calzadokadosh.com",
        url: "https://calzadokadosh.com/products/zueco-anastacia-verde-aceituna",
        foto: "/tableros/look-oliva/zuecos.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0454/9984/2727/files/35_d58de3bd-2b0f-4946-8dcb-17a9ffafad1c.jpg?v=1750461272",
        precioCop: 139900,
      },
    ],
  },
  {
    slug: "look-onix",
    titulo: "Estampado ónix y denim",
    frase: "Pantalón ancho estampado blanco y negro con camisa de jean y tenis blancos: cómodo para trabajar afuera.",
    modelo: { foto: "/tableros/look-onix/modelo.jpg", alt: "Modelo con pantalón ancho estampado blanco y negro, camisa de jean y tenis blancos, trabajando en una terraza con vista a las montañas" },
    prendas: [
      {
        titulo: "Pantalón Cande Onix",
        tienda: "Nitta Bonita",
        dominio: "nittabonita.com",
        url: "https://nittabonita.com/products/pantalon-cande-onix",
        foto: "/tableros/look-onix/pantalon.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0802/2769/6922/files/00A2072D-956D-4C19-8C42-8010295C42CB.jpg",
        precioCop: 84500,
      },
    ],
  },
  {
    slug: "look-boho",
    titulo: "Conjunto boho y botas blancas",
    frase: "Camisa y pantalón boho de colores con botas texanas blancas: un conjunto para recorrer el centro histórico.",
    modelo: { foto: "/tableros/look-boho/modelo.jpg", alt: "Modelo con camisa y pantalón boho estampados de colores y botas texanas blancas, en una plaza colonial" },
    prendas: [
      {
        titulo: "Camisa Manga Larga Boho Isadora",
        tienda: "Vida Mía",
        dominio: "vidamia.co",
        url: "https://vidamia.co/products/camisa-manga-larga-boho-isadora",
        foto: "/tableros/look-boho/camisa.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0490/4357/0850/files/camisa-isadora-boho6.jpg?v=1796076930",
        precioCop: 178000,
      },
      {
        titulo: "Pantalón Largo Boho Colores Asami",
        tienda: "Vida Mía",
        dominio: "vidamia.co",
        url: "https://vidamia.co/products/pantalon-largo-boho-colores-asami",
        foto: "/tableros/look-boho/pantalon.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0490/4357/0850/files/pantalon-asami-boho9.jpg?v=1796077279",
        precioCop: 178000,
      },
      {
        titulo: "Botas Celeste Talco",
        tienda: "Lola Relola",
        dominio: "lolarelola.com",
        url: "https://lolarelola.com/products/botas-celeste-talco",
        foto: "/tableros/look-boho/botas.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0933/2863/8323/files/Celeste_talcoLateral.jpg?v=1792623253",
        precioCop: 890000,
      },
    ],
  },
  {
    slug: "look-judeline",
    titulo: "Vestido blanco y sandalias de color",
    frase: "Vestido largo asimétrico con bordados y sandalias jelly naranja: fresco para un paseo de pueblo.",
    modelo: { foto: "/tableros/look-judeline/modelo.jpg", alt: "Modelo con vestido largo blanco de un hombro con bordados y sandalias naranja, caminando por una calle de casas de colores" },
    prendas: [
      {
        titulo: "Vestido asimétrico con bordados Judeline",
        tienda: "Jeans and Blouses",
        dominio: "jeansandblouses.com",
        url: "https://jeansandblouses.com/products/vestido-asimetrico-bordados-judeline",
        foto: "/tableros/look-judeline/vestido.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0600/9166/2494/files/PTJ02351200-vestido-largo-con-textura.png?v=1796250538",
        precioCop: 200900,
      },
      {
        titulo: "Sandalias Jelly Flip By Aerie",
        tienda: "American Eagle · Aerie",
        dominio: "ae.com.co",
        url: "https://www.ae.com.co/sandalias-jelly-flip-by-aerie-14992390-717/p",
        foto: "/tableros/look-judeline/sandalias.jpg",
        fotoTienda: "https://americaneagle.vtexassets.com/arquivos/ids/11873011-800-auto?v=639161031798430000&width=800&height=auto&aspect=true",
        precioCop: 103920,
      },
    ],
  },
  {
    slug: "look-flores",
    titulo: "Lunares, flores y zuecos",
    frase: "Blusa halter de lunares, jean con estampado de flores y zuecos de cuero con cadena: mezcla de estampados para el día.",
    modelo: { foto: "/tableros/look-flores/modelo.jpg", alt: "Modelo con blusa halter negra de lunares, jean azul estampado de flores y zuecos café con cadena, en una tienda de bolsos de cuero" },
    prendas: [
      {
        titulo: "Blusa Olesia",
        tienda: "Especia",
        dominio: "especia.com.co",
        url: "https://especia.com.co/products/blusa-olesia",
        foto: "/tableros/look-flores/blusa.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/1609/0947/files/BT_OLESIA_03.jpg?v=1781017785",
        precioCop: 291130,
      },
      {
        titulo: "Jean Estampado Floral con Correa Azul",
        tienda: "Bybla",
        dominio: "bybla.com.co",
        url: "https://www.bybla.com.co/products/jean-estampado-floral-con-correa-azul",
        foto: "/tableros/look-flores/jean.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0476/8972/8155/files/jean-estampado-floral-con-correa-azul-1.jpg?v=1795499156",
        precioCop: 399900,
      },
      {
        titulo: "Zueco en cuero café con acabado envejecido y cadena negra",
        tienda: "Cosmos",
        dominio: "modacosmos.com",
        url: "https://modacosmos.com/products/zueco-en-cuero-cafe-107176-cosmos",
        foto: "/tableros/look-flores/zuecos.jpg",
        fotoTienda: "https://modacosmos.com/cdn/shop/files/107176CAFE_1.jpg?v=1793135378&width=1200",
        precioCop: 319900,
      },
    ],
  },
  {
    slug: "look-gonna",
    titulo: "Un hombro, capas y gamuza",
    frase: "Camisa de un hombro con volante, falda midi en capas y botas altas de gamuza café: elegante para caminar la ciudad.",
    modelo: { foto: "/tableros/look-gonna/modelo.jpg", alt: "Modelo con camisa blanca de un hombro, falda midi asimétrica color arena con cordón y botas altas de gamuza café, frente a una vitrina" },
    prendas: [
      {
        titulo: "Camisa Marfil Celina",
        tienda: "Vida Mía",
        dominio: "vidamia.co",
        url: "https://vidamia.co/products/camisa-marfil-celina",
        foto: "/tableros/look-gonna/camisa.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0490/4357/0850/files/Camisa--Marfil---Celina.jpg?v=1789056091",
        precioCop: 71200,
      },
      {
        titulo: "Falda midi asimétrica Gonna",
        tienda: "Jeans and Blouses",
        dominio: "jeansandblouses.com",
        url: "https://jeansandblouses.com/products/falda-midi-asimetrica-gonna",
        foto: "/tableros/look-gonna/falda.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0600/9166/2494/files/PTJ00891200-falda-en-capas-color-arena.png?v=1787945578",
        precioCop: 112000,
      },
      {
        titulo: "Botas slouchy en cuero gamuzado Honey",
        tienda: "Vélez",
        dominio: "velez.com.co",
        url: "https://www.velez.com.co/botas-1042112-12/p",
        foto: "/tableros/look-gonna/botas.jpg",
        fotoTienda: "/tableros/look-gonna/botas.jpg",
        precioCop: 1019900,
      },
    ],
  },
  {
    slug: "look-girasol",
    titulo: "Satín amarillo y botas vaqueras",
    frase: "Blazer de satín amarillo con short a juego y botas vaqueras de gamuza: color para salir de día.",
    modelo: { foto: "/tableros/look-girasol/modelo.jpg", alt: "Modelo con blazer y short de satín amarillo y botas vaqueras de gamuza color arena, en una calle de ladrillo" },
    prendas: [
      {
        titulo: "Blazer Girasol",
        tienda: "Malva · Alitza García",
        dominio: "malvaonline.com",
        url: "https://co.malvaonline.com/products/blazer-girasol",
        foto: "/tableros/look-girasol/blazer.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0550/3293/8662/files/BLAGIRAYELLOW_1.jpg?v=1769563966",
        precioCop: 1485000,
      },
      {
        titulo: "Moon Chaser Western Boots",
        tienda: "Coralina",
        dominio: "coralina.shop",
        url: "https://coralina.shop/products/moon-chaser-western-boots",
        foto: "/tableros/look-girasol/botas.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0695/1197/1034/files/1A98E0F3-5649-4944-8958-B1CE518B3CE6.jpg?v=1781284707",
        precioCop: 560000,
      },
    ],
  },
  {
    slug: "look-olesia",
    titulo: "Lunares, jean y brillo",
    frase: "Blusa de lunares, falda de jean y botines con brillo: un look para la Navidad.",
    modelo: { foto: "/tableros/look-olesia/modelo.jpg", alt: "Modelo con la blusa de lunares, la falda de jean y los botines con brillo, en una sala con árbol de Navidad" },
    prendas: [
      {
        titulo: "Blusa Olesia",
        tienda: "Especia",
        dominio: "especia.com.co",
        url: "https://especia.com.co/products/blusa-olesia",
        foto: "/tableros/look-olesia/blusa.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/1609/0947/files/BT_OLESIA_03.jpg?v=1781017785",
        precioCop: 291130,
      },
      {
        titulo: "Falda para mujer algodón lyocell",
        tienda: "Arturo Calle",
        dominio: "arturocalle.com",
        url: "https://www.arturocalle.com/falda-para-mujer-algodon-lyocell-58700/p",
        foto: "/tableros/look-olesia/falda.jpg",
        fotoTienda: "https://arturocalle.vteximg.com.br/arquivos/ids/975521/MUJER-FALDA-10158700-AZUL-740_1.jpg?v=63932266656367000",
        precioCop: 135991,
      },
      {
        titulo: "Botines punta fina brillos tacón",
        tienda: "ELA",
        dominio: "ela.com.co",
        url: "https://www.ela.com.co/botines-punta-fina-brillos-tacon-e084903-/p",
        foto: "/tableros/look-olesia/botin.jpg",
        fotoTienda: "https://elaco.vteximg.com.br/arquivos/ids/926508/e084903-negro-1.jpg?v=639299399391930000",
        precioCop: 195930,
      },
    ],
  },
  {
    slug: "look-cena",
    titulo: "Flecos, flores y botas",
    frase: "Camiseta negra con flecos, falda estampada y botas vaqueras: para la cena de Navidad.",
    modelo: { foto: "/tableros/look-cena/modelo.jpg", alt: "Modelo con camiseta negra de flecos, falda estampada de flores y botas vaqueras, en una cena de Navidad" },
    prendas: [
      {
        titulo: "Camiseta negra flecos",
        tienda: "Gracies",
        dominio: "gracies.com.co",
        url: "https://gracies.com.co/products/camiseta-negra-flecos",
        foto: "/tableros/look-cena/camiseta.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0739/6379/8845/files/WhatsAppImage2026-10-24at11.44.45AM_1.jpg?v=1795999886",
        precioCop: 109000,
      },
      {
        titulo: "Falda Elvira",
        tienda: "Eléntari",
        dominio: "elentari.co",
        url: "https://elentari.co/products/falda-elvira-negra",
        foto: "/tableros/look-cena/falda.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0597/7967/8372/files/343.jpg?v=1788377970",
        precioCop: 124900,
      },
      {
        titulo: "Botas Duna",
        tienda: "Inmaculada VJ",
        dominio: "inmaculadavj.com",
        url: "https://inmaculadavj.com/products/botas-duna",
        foto: "/tableros/look-cena/botas.jpg",
        fotoTienda: "https://cdn.shopify.com/s/files/1/0671/9628/9197/files/44ECD472-A95D-494C-956C-3221CF9B2DA1.jpg?v=1788402290",
        precioCop: 598000,
      },
    ],
  },
];

export const tableroPorSlug = (slug: string) => TABLEROS.find((t) => t.slug === slug) ?? null;
