import { DEFAULT_DATA } from './seed';
import type { Chapter, Subject } from './types';
import { chapterMatchesTrack, getActiveExams, hasChapterContent, type TrackUser } from './utils';

export interface SyllabusChapterPreset {
  num: string;
  title: string;
  hiTitle: string;
}

type SubjectChapterMap = Record<string, SyllabusChapterPreset[]>;

const CLASS_9_SYLLABUS: SubjectChapterMap = {
  sci: [
    { num: 'Ch 1', title: 'Matter in Our Surroundings', hiTitle: 'हमारे आस-पास के पदार्थ' },
    { num: 'Ch 2', title: 'Is Matter Around Us Pure?', hiTitle: 'क्या हमारे आस-पास के पदार्थ शुद्ध हैं?' },
    { num: 'Ch 3', title: 'Atoms and Molecules', hiTitle: 'परमाणु एवं अणु' },
    { num: 'Ch 4', title: 'Structure of the Atom', hiTitle: 'परमाणु की संरचना' },
    { num: 'Ch 5', title: 'The Fundamental Unit of Life', hiTitle: 'जीवन की मौलिक इकाई' },
    { num: 'Ch 6', title: 'Tissues', hiTitle: 'ऊतक' },
    { num: 'Ch 7', title: 'Motion', hiTitle: 'गति' },
    { num: 'Ch 8', title: 'Force and Laws of Motion', hiTitle: 'बल तथा गति के नियम' },
    { num: 'Ch 9', title: 'Gravitation', hiTitle: 'गुरुत्वाकर्षण' },
    { num: 'Ch 10', title: 'Work and Energy', hiTitle: 'कार्य तथा ऊर्जा' },
    { num: 'Ch 11', title: 'Sound', hiTitle: 'ध्वनि' },
    { num: 'Ch 12', title: 'Improvement in Food Resources', hiTitle: 'खाद्य संसाधनों में सुधार' },
  ],
  math: [
    { num: 'Ch 1', title: 'Number Systems', hiTitle: 'संख्या पद्धति' },
    { num: 'Ch 2', title: 'Polynomials', hiTitle: 'बहुपद' },
    { num: 'Ch 3', title: 'Coordinate Geometry', hiTitle: 'निर्देशांक ज्यामिति' },
    { num: 'Ch 4', title: 'Linear Equations in Two Variables', hiTitle: 'दो चरों वाले रैखिक समीकरण' },
    { num: 'Ch 5', title: "Introduction to Euclid's Geometry", hiTitle: 'यूक्लिड की ज्यामिति का परिचय' },
    { num: 'Ch 6', title: 'Lines and Angles', hiTitle: 'रेखाएँ और कोण' },
    { num: 'Ch 7', title: 'Triangles', hiTitle: 'त्रिभुज' },
    { num: 'Ch 8', title: 'Quadrilaterals', hiTitle: 'चतुर्भुज' },
    { num: 'Ch 9', title: 'Circles', hiTitle: 'वृत्त' },
    { num: 'Ch 10', title: "Heron's Formula", hiTitle: 'हीरोन का सूत्र' },
    { num: 'Ch 11', title: 'Surface Areas and Volumes', hiTitle: 'पृष्ठीय क्षेत्रफल और आयतन' },
    { num: 'Ch 12', title: 'Statistics', hiTitle: 'सांख्यिकी' },
  ],
  sst: [
    { num: 'Hist 1', title: 'The French Revolution', hiTitle: 'फ्रांसीसी क्रांति' },
    {
      num: 'Hist 2',
      title: 'Socialism in Europe and the Russian Revolution',
      hiTitle: 'यूरोप में समाजवाद एवं रूसी क्रांति',
    },
    { num: 'Hist 3', title: 'Nazism and the Rise of Hitler', hiTitle: 'नात्सीवाद और हिटलर का उदय' },
    { num: 'Hist 4', title: 'Forest Society and Colonialism', hiTitle: 'वन्य समाज और उपनिवेशवाद' },
    { num: 'Hist 5', title: 'Pastoralists in the Modern World', hiTitle: 'आधुनिक विश्व में चरवाहे' },
    { num: 'Geo 1', title: 'India: Size and Location', hiTitle: 'भारत: आकार और स्थिति' },
    { num: 'Geo 2', title: 'Physical Features of India', hiTitle: 'भारत का भौतिक स्वरूप' },
    { num: 'Geo 3', title: 'Drainage', hiTitle: 'अपवाह' },
    { num: 'Geo 4', title: 'Climate', hiTitle: 'जलवायु' },
    { num: 'Geo 5', title: 'Natural Vegetation and Wildlife', hiTitle: 'प्राकृतिक वनस्पति तथा वन्य प्राणी' },
    { num: 'Geo 6', title: 'Population', hiTitle: 'जनसंख्या' },
    { num: 'Civ 1', title: 'What is Democracy? Why Democracy?', hiTitle: 'लोकतंत्र क्या? लोकतंत्र क्यों?' },
    { num: 'Civ 2', title: 'Constitutional Design', hiTitle: 'संविधान निर्माण' },
    { num: 'Civ 3', title: 'Electoral Politics', hiTitle: 'चुनावी राजनीति' },
    { num: 'Civ 4', title: 'Working of Institutions', hiTitle: 'संस्थाओं का कामकाज' },
    { num: 'Civ 5', title: 'Democratic Rights', hiTitle: 'लोकतांत्रिक अधिकार' },
    { num: 'Eco 1', title: 'The Story of Village Palampur', hiTitle: 'पालमपुर गाँव की कहानी' },
    { num: 'Eco 2', title: 'People as Resource', hiTitle: 'संसाधन के रूप में लोग' },
    { num: 'Eco 3', title: 'Poverty as a Challenge', hiTitle: 'निर्धनता: एक चुनौती' },
    { num: 'Eco 4', title: 'Food Security in India', hiTitle: 'भारत में खाद्य सुरक्षा' },
  ],
  eng: [
    { num: 'Ch 1', title: 'The Fun They Had', hiTitle: 'वह मज़ा जो उन्हें आया (Beehive)' },
    { num: 'Ch 2', title: 'The Sound of Music', hiTitle: 'संगीत की ध्वनि (Beehive)' },
    { num: 'Ch 3', title: 'The Little Girl', hiTitle: 'छोटी लड़की (Beehive)' },
    { num: 'Ch 4', title: 'A Truly Beautiful Mind', hiTitle: 'एक सच्चा सुंदर मन (Beehive)' },
    { num: 'Ch 5', title: 'The Snake and the Mirror', hiTitle: 'साँप और दर्पण (Beehive)' },
    { num: 'Ch 6', title: 'My Childhood', hiTitle: 'मेरा बचपन (Beehive)' },
    { num: 'Ch 7', title: 'Reach for the Top', hiTitle: 'शिखर तक पहुँचें (Beehive)' },
    { num: 'Ch 8', title: 'Kathmandu', hiTitle: 'काठमांडू (Beehive)' },
    { num: 'Ch 9', title: 'If I Were You', hiTitle: 'अगर मैं तुम्हारी जगह होता (Beehive)' },
    { num: 'Poems', title: 'Beehive: Complete Poetry', hiTitle: 'काव्य खंड (Beehive Poetry)' },
    { num: 'Supp', title: 'Moments: Supplementary Reader', hiTitle: 'पूरक पाठ्यपुस्तक (Moments)' },
    { num: 'Gram', title: 'Grammar & Writing Skills', hiTitle: 'व्याकरण एवं लेखन कौशल' },
  ],
  hin: [
    { num: 'खंड 1', title: 'Gadya Khand (Prose)', hiTitle: 'गद्य खंड (क्षितिज)' },
    { num: 'खंड 2', title: 'Padya Khand (Poetry)', hiTitle: 'काव्य खंड (क्षितिज)' },
    { num: 'खंड 3', title: 'Kritika / Ekanki', hiTitle: 'कृतिका / एकांकी' },
    { num: 'खंड 4', title: 'Vyakaran & Rachna', hiTitle: 'हिन्दी व्याकरण एवं रचना' },
  ],
  cs: [
    { num: 'Unit 1', title: 'Communication & Self-Management', hiTitle: 'संचार एवं स्व-प्रबंधन' },
    { num: 'Unit 2', title: 'ICT & Computer Basics', hiTitle: 'आईसीटी एवं कंप्यूटर की मूल बातें' },
    { num: 'Unit 3', title: 'Digital Documentation', hiTitle: 'डिजिटल दस्तावेज़ीकरण' },
    { num: 'Unit 4', title: 'Electronic Spreadsheet', hiTitle: 'इलेक्ट्रॉनिक स्प्रेडशीट' },
    { num: 'Unit 5', title: 'Digital Presentation & Python Intro', hiTitle: 'प्रेज़ेंटेशन एवं पायथन परिचय' },
  ],
};

const CLASS_10_SYLLABUS: SubjectChapterMap = {
  sci: [
    { num: 'Ch 1', title: 'Chemical Reactions and Equations', hiTitle: 'रासायनिक अभिक्रियाएँ एवं समीकरण' },
    { num: 'Ch 2', title: 'Acids, Bases and Salts', hiTitle: 'अम्ल, क्षारक एवं लवण' },
    { num: 'Ch 3', title: 'Metals and Non-metals', hiTitle: 'धातु एवं अधातु' },
    { num: 'Ch 4', title: 'Carbon and its Compounds', hiTitle: 'कार्बन एवं उसके यौगिक' },
    { num: 'Ch 5', title: 'Life Processes', hiTitle: 'जैव प्रक्रम' },
    { num: 'Ch 6', title: 'Control and Coordination', hiTitle: 'नियंत्रण एवं समन्वय' },
    { num: 'Ch 7', title: 'How do Organisms Reproduce?', hiTitle: 'जीव जनन कैसे करते हैं?' },
    { num: 'Ch 8', title: 'Heredity', hiTitle: 'आनुवंशिकता' },
    { num: 'Ch 9', title: 'Light: Reflection and Refraction', hiTitle: 'प्रकाश: परावर्तन तथा अपवर्तन' },
    { num: 'Ch 10', title: 'The Human Eye and the Colourful World', hiTitle: 'मानव नेत्र तथा रंगबिरंगा संसार' },
    { num: 'Ch 11', title: 'Electricity', hiTitle: 'विद्युत' },
    { num: 'Ch 12', title: 'Magnetic Effects of Electric Current', hiTitle: 'विद्युत धारा के चुंबकीय प्रभाव' },
    { num: 'Ch 13', title: 'Our Environment', hiTitle: 'हमारा पर्यावरण' },
  ],
  math: [
    { num: 'Ch 1', title: 'Real Numbers', hiTitle: 'वास्तविक संख्याएँ' },
    { num: 'Ch 2', title: 'Polynomials', hiTitle: 'बहुपद' },
    { num: 'Ch 3', title: 'Pair of Linear Equations in Two Variables', hiTitle: 'दो चर वाले रैखिक समीकरण युग्म' },
    { num: 'Ch 4', title: 'Quadratic Equations', hiTitle: 'द्विघात समीकरण' },
    { num: 'Ch 5', title: 'Arithmetic Progressions', hiTitle: 'समांतर श्रेढ़ियाँ' },
    { num: 'Ch 6', title: 'Triangles', hiTitle: 'त्रिभुज' },
    { num: 'Ch 7', title: 'Coordinate Geometry', hiTitle: 'निर्देशांक ज्यामिति' },
    { num: 'Ch 8', title: 'Introduction to Trigonometry', hiTitle: 'त्रिकोणमिति का परिचय' },
    { num: 'Ch 9', title: 'Some Applications of Trigonometry', hiTitle: 'त्रिकोणमिति के कुछ अनुप्रयोग' },
    { num: 'Ch 10', title: 'Circles', hiTitle: 'वृत्त' },
    { num: 'Ch 11', title: 'Areas Related to Circles', hiTitle: 'वृत्तों से संबंधित क्षेत्रफल' },
    { num: 'Ch 12', title: 'Surface Areas and Volumes', hiTitle: 'पृष्ठीय क्षेत्रफल और आयतन' },
    { num: 'Ch 13', title: 'Statistics', hiTitle: 'सांख्यिकी' },
    { num: 'Ch 14', title: 'Probability', hiTitle: 'प्रायिकता' },
  ],
  sst: [
    { num: 'Hist 1', title: 'The Rise of Nationalism in Europe', hiTitle: 'यूरोप में राष्ट्रवाद का उदय' },
    { num: 'Hist 2', title: 'Nationalism in India', hiTitle: 'भारत में राष्ट्रवाद' },
    { num: 'Hist 3', title: 'The Making of a Global World', hiTitle: 'भूमंडलीकृत विश्व का बनना' },
    { num: 'Hist 4', title: 'The Age of Industrialisation', hiTitle: 'औद्योगीकरण का युग' },
    { num: 'Hist 5', title: 'Print Culture and the Modern World', hiTitle: 'मुद्रण संस्कृति और आधुनिक दुनिया' },
    { num: 'Geo 1', title: 'Resources and Development', hiTitle: 'संसाधन एवं विकास' },
    { num: 'Geo 2', title: 'Forest and Wildlife Resources', hiTitle: 'वन एवं वन्य जीव संसाधन' },
    { num: 'Geo 3', title: 'Water Resources', hiTitle: 'जल संसाधन' },
    { num: 'Geo 4', title: 'Agriculture', hiTitle: 'कृषि' },
    { num: 'Geo 5', title: 'Minerals and Energy Resources', hiTitle: 'खनिज तथा ऊर्जा संसाधन' },
    { num: 'Geo 6', title: 'Manufacturing Industries', hiTitle: 'विनिर्माण उद्योग' },
    { num: 'Geo 7', title: 'Lifelines of National Economy', hiTitle: 'राष्ट्रीय अर्थव्यवस्था की जीवन रेखाएँ' },
    { num: 'Civ 1', title: 'Power Sharing', hiTitle: 'सत्ता की साझेदारी' },
    { num: 'Civ 2', title: 'Federalism', hiTitle: 'संघवाद' },
    { num: 'Civ 3', title: 'Gender, Religion and Caste', hiTitle: 'जाति, धर्म और लैंगिक मसले' },
    { num: 'Civ 4', title: 'Political Parties', hiTitle: 'राजनीतिक दल' },
    { num: 'Civ 5', title: 'Outcomes of Democracy', hiTitle: 'लोकतंत्र के परिणाम' },
    { num: 'Eco 1', title: 'Development', hiTitle: 'विकास' },
    { num: 'Eco 2', title: 'Sectors of the Indian Economy', hiTitle: 'भारतीय अर्थव्यवस्था के क्षेत्रक' },
    { num: 'Eco 3', title: 'Money and Credit', hiTitle: 'मुद्रा और साख' },
    { num: 'Eco 4', title: 'Globalisation and the Indian Economy', hiTitle: 'वैश्वीकरण और भारतीय अर्थव्यवस्था' },
    { num: 'Eco 5', title: 'Consumer Rights', hiTitle: 'उपभोक्ता अधिकार' },
  ],
  eng: [
    { num: 'Ch 1', title: 'A Letter to God', hiTitle: 'भगवान के नाम एक पत्र (First Flight)' },
    {
      num: 'Ch 2',
      title: 'Nelson Mandela: Long Walk to Freedom',
      hiTitle: 'नेल्सन मंडेला: आज़ादी की लंबी यात्रा',
    },
    { num: 'Ch 3', title: 'Two Stories About Flying', hiTitle: 'उड़ान के बारे में दो कहानियाँ' },
    { num: 'Ch 4', title: 'From the Diary of Anne Frank', hiTitle: 'ऐनी फ्रैंक की डायरी से' },
    { num: 'Ch 5', title: 'Glimpses of India', hiTitle: 'भारत की झलकियाँ' },
    { num: 'Ch 6', title: 'Mijbil the Otter', hiTitle: 'मिजबिल ऊदबिलाव' },
    { num: 'Ch 7', title: 'Madam Rides the Bus', hiTitle: 'मैडम बस की सवारी करती हैं' },
    { num: 'Ch 8', title: 'The Sermon at Benares', hiTitle: 'बनारस में उपदेश' },
    { num: 'Ch 9', title: 'The Proposal', hiTitle: 'प्रस्ताव (The Proposal)' },
    { num: 'Poems', title: 'First Flight: Complete Poetry', hiTitle: 'काव्य खंड (First Flight Poetry)' },
    { num: 'Supp', title: 'Footprints Without Feet', hiTitle: 'पूरक पाठ्यपुस्तक (Supplementary)' },
    { num: 'Gram', title: 'Grammar, Letter & Analytical Paragraph', hiTitle: 'व्याकरण एवं लेखन कौशल' },
  ],
  hin: [
    { num: 'खंड 1', title: 'Gadya Khand (Prose)', hiTitle: 'गद्य खंड' },
    { num: 'खंड 2', title: 'Padya Khand (Poetry)', hiTitle: 'काव्य खंड' },
    { num: 'खंड 3', title: 'Kritika / Sanskrit Khand', hiTitle: 'कृतिका / संस्कृत खंड' },
    { num: 'खंड 4', title: 'Vyakaran & Nibandh', hiTitle: 'व्याकरण एवं निबंध' },
  ],
  cs: [
    { num: 'Unit 1', title: 'Digital Documentation (Advanced)', hiTitle: 'डिजिटल दस्तावेज़ीकरण (एडवांस)' },
    { num: 'Unit 2', title: 'Electronic Spreadsheet (Advanced)', hiTitle: 'स्प्रेडशीट (एडवांस)' },
    { num: 'Unit 3', title: 'Database Management (SQL)', hiTitle: 'डेटाबेस प्रबंधन (SQL)' },
    { num: 'Unit 4', title: 'Web Applications & Security', hiTitle: 'वेब अनुप्रयोग एवं सुरक्षा' },
  ],
};

const CLASS_11_SYLLABUS: SubjectChapterMap = {
  phy: [
    { num: 'Ch 1', title: 'Units and Measurements', hiTitle: 'मात्रक और मापन' },
    { num: 'Ch 2', title: 'Motion in a Straight Line', hiTitle: 'सरल रेखा में गति' },
    { num: 'Ch 3', title: 'Motion in a Plane', hiTitle: 'समतल में गति' },
    { num: 'Ch 4', title: 'Laws of Motion', hiTitle: 'गति के नियम' },
    { num: 'Ch 5', title: 'Work, Energy and Power', hiTitle: 'कार्य, ऊर्जा और शक्ति' },
    { num: 'Ch 6', title: 'System of Particles and Rotational Motion', hiTitle: 'कणों के निकाय तथा घूर्णी गति' },
    { num: 'Ch 7', title: 'Gravitation', hiTitle: 'गुरुत्वाकर्षण' },
    { num: 'Ch 8', title: 'Mechanical Properties of Solids', hiTitle: 'ठोसों के यांत्रिक गुण' },
    { num: 'Ch 9', title: 'Mechanical Properties of Fluids', hiTitle: 'तरलों के यांत्रिक गुण' },
    { num: 'Ch 10', title: 'Thermal Properties of Matter', hiTitle: 'द्रव्य के तापीय गुण' },
    { num: 'Ch 11', title: 'Thermodynamics', hiTitle: 'ऊष्मागतिकी' },
    { num: 'Ch 12', title: 'Kinetic Theory', hiTitle: 'अणुगति सिद्धांत' },
    { num: 'Ch 13', title: 'Oscillations', hiTitle: 'दोलन' },
    { num: 'Ch 14', title: 'Waves', hiTitle: 'तरंगें' },
  ],
  chem: [
    { num: 'Ch 1', title: 'Some Basic Concepts of Chemistry', hiTitle: 'रसायन विज्ञान की कुछ मूल अवधारणाएँ' },
    { num: 'Ch 2', title: 'Structure of Atom', hiTitle: 'परमाणु की संरचना' },
    {
      num: 'Ch 3',
      title: 'Classification of Elements & Periodicity',
      hiTitle: 'तत्वों का वर्गीकरण एवं गुणधर्मों में आवर्तिता',
    },
    {
      num: 'Ch 4',
      title: 'Chemical Bonding and Molecular Structure',
      hiTitle: 'रासायनिक आबंधन तथा आण्विक संरचना',
    },
    { num: 'Ch 5', title: 'Chemical Thermodynamics', hiTitle: 'ऊष्मागतिकी' },
    { num: 'Ch 6', title: 'Equilibrium', hiTitle: 'साम्यावस्था' },
    { num: 'Ch 7', title: 'Redox Reactions', hiTitle: 'अपचयोपचय अभिक्रियाएँ' },
    {
      num: 'Ch 8',
      title: 'Organic Chemistry: Basic Principles (GOC)',
      hiTitle: 'कार्बनिक रसायन: कुछ आधारभूत सिद्धांत',
    },
    { num: 'Ch 9', title: 'Hydrocarbons', hiTitle: 'हाइड्रोकार्बन' },
  ],
  math: [
    { num: 'Ch 1', title: 'Sets', hiTitle: 'समुच्चय' },
    { num: 'Ch 2', title: 'Relations and Functions', hiTitle: 'संबंध एवं फलन' },
    { num: 'Ch 3', title: 'Trigonometric Functions', hiTitle: 'त्रिकोणमितीय फलन' },
    {
      num: 'Ch 4',
      title: 'Complex Numbers and Quadratic Equations',
      hiTitle: 'सम्मिश्र संख्याएँ और द्विघात समीकरण',
    },
    { num: 'Ch 5', title: 'Linear Inequalities', hiTitle: 'रैखिक असमिकाएँ' },
    { num: 'Ch 6', title: 'Permutations and Combinations', hiTitle: 'क्रमचय और संचय' },
    { num: 'Ch 7', title: 'Binomial Theorem', hiTitle: 'द्विपद प्रमेय' },
    { num: 'Ch 8', title: 'Sequences and Series', hiTitle: 'अनुक्रम तथा श्रेणी' },
    { num: 'Ch 9', title: 'Straight Lines', hiTitle: 'सरल रेखाएँ' },
    { num: 'Ch 10', title: 'Conic Sections', hiTitle: 'शंकु परिच्छेद' },
    { num: 'Ch 11', title: 'Introduction to 3D Geometry', hiTitle: 'त्रिविमीय ज्यामिति का परिचय' },
    { num: 'Ch 12', title: 'Limits and Derivatives', hiTitle: 'सीमा और अवकलज' },
    { num: 'Ch 13', title: 'Statistics', hiTitle: 'सांख्यिकी' },
    { num: 'Ch 14', title: 'Probability', hiTitle: 'प्रायिकता' },
  ],
  bio: [
    { num: 'Ch 1', title: 'The Living World', hiTitle: 'जीव जगत' },
    { num: 'Ch 2', title: 'Biological Classification', hiTitle: 'जीव जगत का वर्गीकरण' },
    { num: 'Ch 3', title: 'Plant Kingdom', hiTitle: 'वनस्पति जगत' },
    { num: 'Ch 4', title: 'Animal Kingdom', hiTitle: 'प्राणी जगत' },
    { num: 'Ch 5', title: 'Morphology of Flowering Plants', hiTitle: 'पुष्पी पादपों की आकारिकी' },
    { num: 'Ch 6', title: 'Anatomy of Flowering Plants', hiTitle: 'पुष्पी पादपों का शारीर' },
    { num: 'Ch 7', title: 'Structural Organisation in Animals', hiTitle: 'प्राणियों में संरचनात्मक संगठन' },
    { num: 'Ch 8', title: 'Cell: The Unit of Life', hiTitle: 'कोशिका: जीवन की इकाई' },
    { num: 'Ch 9', title: 'Biomolecules', hiTitle: 'जैव अणु' },
    { num: 'Ch 10', title: 'Cell Cycle and Cell Division', hiTitle: 'कोशिका चक्र और कोशिका विभाजन' },
    { num: 'Ch 11', title: 'Photosynthesis in Higher Plants', hiTitle: 'उच्च पादपों में प्रकाश-संश्लेषण' },
    { num: 'Ch 12', title: 'Respiration in Plants', hiTitle: 'पादप में श्वसन' },
    { num: 'Ch 13', title: 'Plant Growth and Development', hiTitle: 'पादप वृद्धि एवं परिवर्धन' },
    { num: 'Ch 14', title: 'Breathing and Exchange of Gases', hiTitle: 'श्वसन और गैसों का विनिमय' },
    { num: 'Ch 15', title: 'Body Fluids and Circulation', hiTitle: 'शरीर द्रव तथा परिसंचरण' },
    {
      num: 'Ch 16',
      title: 'Excretory Products and their Elimination',
      hiTitle: 'उत्सर्जी उत्पाद एवं उनका निष्कासन',
    },
    { num: 'Ch 17', title: 'Locomotion and Movement', hiTitle: 'गमन एवं संचलन' },
    { num: 'Ch 18', title: 'Neural Control and Coordination', hiTitle: 'तंत्रिकीय नियंत्रण एवं समन्वय' },
    { num: 'Ch 19', title: 'Chemical Coordination and Integration', hiTitle: 'रासायनिक समन्वय तथा एकीकरण' },
  ],
  acc: [
    { num: 'Ch 1', title: 'Introduction to Accounting', hiTitle: 'लेखांकन — एक परिचय' },
    { num: 'Ch 2', title: 'Theory Base of Accounting', hiTitle: 'लेखांकन के सैद्धांतिक आधार' },
    { num: 'Ch 3', title: 'Recording of Transactions I', hiTitle: 'लेन-देन का अभिलेखन - I' },
    { num: 'Ch 4', title: 'Recording of Transactions II', hiTitle: 'लेन-देन का अभिलेखन - II' },
    { num: 'Ch 5', title: 'Bank Reconciliation Statement', hiTitle: 'बैंक समाधान विवरण' },
    { num: 'Ch 6', title: 'Trial Balance and Rectification of Errors', hiTitle: 'तलपट एवं अशुद्धियों का शोधन' },
    { num: 'Ch 7', title: 'Depreciation, Provisions and Reserves', hiTitle: 'ह्रास, प्रावधान और संचय' },
    { num: 'Ch 8', title: 'Financial Statements I', hiTitle: 'वित्तीय विवरण - I' },
    { num: 'Ch 9', title: 'Financial Statements II', hiTitle: 'वित्तीय विवरण - II' },
  ],
  bst: [
    { num: 'Ch 1', title: 'Business, Trade and Commerce', hiTitle: 'व्यवसाय, व्यापार और वाणिज्य' },
    { num: 'Ch 2', title: 'Forms of Business Organisation', hiTitle: 'व्यावसायिक संगठन के स्वरूप' },
    {
      num: 'Ch 3',
      title: 'Private, Public and Global Enterprises',
      hiTitle: 'निजी, सार्वजनिक एवं भूमंडलीय उपक्रम',
    },
    { num: 'Ch 4', title: 'Business Services', hiTitle: 'व्यावसायिक सेवाएँ' },
    { num: 'Ch 5', title: 'Emerging Modes of Business', hiTitle: 'व्यवसाय की उभरती पद्धतियाँ' },
    { num: 'Ch 6', title: 'Social Responsibilities of Business', hiTitle: 'व्यवसाय का सामाजिक उत्तरदायित्व' },
    { num: 'Ch 7', title: 'Formation of a Company', hiTitle: 'कंपनी का निर्माण' },
    { num: 'Ch 8', title: 'Sources of Business Finance', hiTitle: 'व्यावसायिक वित्त के स्रोत' },
    { num: 'Ch 9', title: 'MSME and Business Entrepreneurship', hiTitle: 'सूक्ष्म, लघु एवं मध्यम उद्यम' },
    { num: 'Ch 10', title: 'Internal Trade', hiTitle: 'आंतरिक व्यापार' },
    { num: 'Ch 11', title: 'International Business', hiTitle: 'अंतर्राष्ट्रीय व्यापार' },
  ],
  eco: [
    { num: 'Stat 1', title: 'Introduction to Statistics', hiTitle: 'सांख्यिकी का परिचय' },
    { num: 'Stat 2', title: 'Collection of Data', hiTitle: 'आँकड़ों का संग्रह' },
    { num: 'Stat 3', title: 'Organisation of Data', hiTitle: 'आँकड़ों का संगठन' },
    { num: 'Stat 4', title: 'Presentation of Data', hiTitle: 'आँकड़ों का प्रस्तुतीकरण' },
    { num: 'Stat 5', title: 'Measures of Central Tendency', hiTitle: 'केंद्रीय प्रवृत्ति के माप' },
    { num: 'Stat 6', title: 'Correlation', hiTitle: 'सहसंबंध' },
    { num: 'Stat 7', title: 'Index Numbers', hiTitle: 'सूचकांक' },
    { num: 'Mic 1', title: 'Introduction to Microeconomics', hiTitle: 'व्यष्टि अर्थशास्त्र का परिचय' },
    { num: 'Mic 2', title: 'Theory of Consumer Behaviour', hiTitle: 'उपभोक्ता के व्यवहार का सिद्धांत' },
    { num: 'Mic 3', title: 'Production and Costs', hiTitle: 'उत्पादन तथा लागत' },
    {
      num: 'Mic 4',
      title: 'Theory of the Firm under Perfect Competition',
      hiTitle: 'पूर्ण प्रतिस्पर्धा की स्थिति में फर्म का सिद्धांत',
    },
    { num: 'Mic 5', title: 'Market Equilibrium', hiTitle: 'बाज़ार संतुलन' },
  ],
  hist: [
    { num: 'Ch 1', title: 'Writing and City Life', hiTitle: 'लेखन कला और शहरी जीवन' },
    { num: 'Ch 2', title: 'An Empire Across Three Continents', hiTitle: 'तीन महाद्वीपों में फैला हुआ साम्राज्य' },
    { num: 'Ch 3', title: 'Nomadic Empires', hiTitle: 'यायावर साम्राज्य' },
    { num: 'Ch 4', title: 'The Three Orders', hiTitle: 'तीन वर्ग' },
    { num: 'Ch 5', title: 'Changing Cultural Traditions', hiTitle: 'बदलती हुई सांस्कृतिक परंपराएँ' },
    { num: 'Ch 6', title: 'Displacing Indigenous Peoples', hiTitle: 'मूल निवासियों का विस्थापन' },
    { num: 'Ch 7', title: 'Paths to Modernisation', hiTitle: 'आधुनिकीकरण के रास्ते' },
  ],
  geo: [
    { num: 'Phys 1', title: 'Geography as a Discipline', hiTitle: 'भूगोल एक विषय के रूप में' },
    { num: 'Phys 2', title: 'Origin and Evolution of the Earth', hiTitle: 'पृथ्वी की उत्पत्ति एवं विकास' },
    { num: 'Phys 3', title: 'Interior of the Earth', hiTitle: 'पृथ्वी की आंतरिक संरचना' },
    {
      num: 'Phys 4',
      title: 'Distribution of Oceans and Continents',
      hiTitle: 'महासागरों और महाद्वीपों का वितरण',
    },
    { num: 'Phys 5', title: 'Geomorphic Processes', hiTitle: 'भू-आकृतिक प्रक्रियाएँ' },
    { num: 'Phys 6', title: 'Landforms and their Evolution', hiTitle: 'भू-आकृतियाँ तथा उनका विकास' },
    { num: 'Phys 7', title: 'Atmosphere: Composition & Structure', hiTitle: 'वायुमंडल का संघटन तथा संरचना' },
    { num: 'Phys 8', title: 'Solar Radiation & Temperature', hiTitle: 'सौर विकिरण, ऊष्मा संतुलन एवं तापमान' },
    { num: 'Phys 9', title: 'Water in the Atmosphere & Oceans', hiTitle: 'वायुमंडल में जल एवं महासागरीय जल' },
    { num: 'Ind 1', title: 'India: Location & Structure', hiTitle: 'भारत: स्थिति एवं संरचना' },
    { num: 'Ind 2', title: 'Drainage System of India', hiTitle: 'अपवाह तंत्र' },
    { num: 'Ind 3', title: 'Climate & Natural Vegetation', hiTitle: 'जलवायु एवं प्राकृतिक वनस्पति' },
    { num: 'Ind 4', title: 'Natural Hazards and Disasters', hiTitle: 'प्राकृतिक संकट तथा आपदाएँ' },
  ],
  pol: [
    { num: 'Con 1', title: 'Constitution: Why and How?', hiTitle: 'संविधान: क्यों और कैसे?' },
    { num: 'Con 2', title: 'Rights in the Indian Constitution', hiTitle: 'भारतीय संविधान में अधिकार' },
    { num: 'Con 3', title: 'Election and Representation', hiTitle: 'चुनाव और प्रतिनिधित्व' },
    { num: 'Con 4', title: 'Executive', hiTitle: 'कार्यपालिका' },
    { num: 'Con 5', title: 'Legislature', hiTitle: 'विधायिका' },
    { num: 'Con 6', title: 'Judiciary', hiTitle: 'न्यायपालिका' },
    { num: 'Con 7', title: 'Federalism', hiTitle: 'संघवाद' },
    { num: 'Con 8', title: 'Local Governments', hiTitle: 'स्थानीय शासन' },
    { num: 'Th 1', title: 'Political Theory: An Introduction', hiTitle: 'राजनीतिक सिद्धांत: एक परिचय' },
    { num: 'Th 2', title: 'Freedom & Equality', hiTitle: 'स्वतंत्रता एवं समानता' },
    { num: 'Th 3', title: 'Social Justice & Rights', hiTitle: 'सामाजिक न्याय एवं अधिकार' },
    {
      num: 'Th 4',
      title: 'Citizenship, Nationalism & Secularism',
      hiTitle: 'नागरिकता, राष्ट्रवाद एवं धर्मनिरपेक्षता',
    },
  ],
  soc: [
    { num: 'Ch 1', title: 'Sociology and Society', hiTitle: 'समाजशास्त्र एवं समाज' },
    { num: 'Ch 2', title: 'Terms, Concepts and Their Use', hiTitle: 'समाजशास्त्र में प्रयुक्त शब्दावली' },
    { num: 'Ch 3', title: 'Understanding Social Institutions', hiTitle: 'सामाजिक संस्थाओं को समझना' },
    { num: 'Ch 4', title: 'Culture and Socialisation', hiTitle: 'संस्कृति तथा समाजीकरण' },
    { num: 'Ch 5', title: 'Doing Sociology: Research Methods', hiTitle: 'समाजशास्त्र: अनुसंधान पद्धतियाँ' },
    { num: 'Ch 6', title: 'Social Structure & Change', hiTitle: 'सामाजिक संरचना एवं परिवर्तन' },
  ],
  eng: [
    { num: 'Ch 1', title: 'The Portrait of a Lady', hiTitle: 'एक महिला का चित्र (Hornbill)' },
    { num: 'Ch 2', title: "We're Not Afraid to Die", hiTitle: 'हम मरने से नहीं डरते (Hornbill)' },
    { num: 'Ch 3', title: 'Discovering Tut: the Saga Continues', hiTitle: 'टुट की खोज (Hornbill)' },
    { num: 'Ch 4', title: 'The Adventure', hiTitle: 'द एडवेंचर (Hornbill)' },
    { num: 'Ch 5', title: 'Silk Road', hiTitle: 'रेशम मार्ग (Hornbill)' },
    { num: 'Poems', title: 'Hornbill: Complete Poetry', hiTitle: 'काव्य खंड (Hornbill Poetry)' },
    { num: 'Supp', title: 'Snapshots: Supplementary Reader', hiTitle: 'पूरक पाठ्यपुस्तक (Snapshots)' },
    { num: 'Gram', title: 'Grammar & Writing Skills', hiTitle: 'व्याकरण एवं लेखन कौशल' },
  ],
  hin: [
    { num: 'खंड 1', title: 'Gadya Khand (Aroh)', hiTitle: 'गद्य खंड (आरोह)' },
    { num: 'खंड 2', title: 'Padya Khand (Aroh)', hiTitle: 'काव्य खंड (आरोह)' },
    { num: 'खंड 3', title: 'Vitan / Katha Bharati', hiTitle: 'वितान / कथा-भारती' },
    { num: 'खंड 4', title: 'Vyakaran & Abhivyakti', hiTitle: 'व्याकरण एवं अभिव्यक्ति' },
  ],
  cs: [
    { num: 'Unit 1', title: 'Computer Systems and Organisation', hiTitle: 'कंप्यूटर सिस्टम एवं संगठन' },
    { num: 'Unit 2', title: 'Computational Thinking & Python', hiTitle: 'कंप्यूटेशनल थिंकिंग एवं पायथन' },
    { num: 'Unit 3', title: 'Society, Law and Ethics', hiTitle: 'समाज, कानून एवं नैतिकता' },
  ],
};

const CLASS_12_SYLLABUS: SubjectChapterMap = {
  phy: [
    { num: 'Ch 1', title: 'Electric Charges and Fields', hiTitle: 'वैद्युत आवेश तथा क्षेत्र' },
    { num: 'Ch 2', title: 'Electrostatic Potential and Capacitance', hiTitle: 'स्थिरवैद्युत विभव तथा धारिता' },
    { num: 'Ch 3', title: 'Current Electricity', hiTitle: 'विद्युत धारा' },
    { num: 'Ch 4', title: 'Moving Charges and Magnetism', hiTitle: 'गतिमान आवेश और चुंबकत्व' },
    { num: 'Ch 5', title: 'Magnetism and Matter', hiTitle: 'चुंबकत्व एवं द्रव्य' },
    { num: 'Ch 6', title: 'Electromagnetic Induction', hiTitle: 'वैद्युतचुंबकीय प्रेरण' },
    { num: 'Ch 7', title: 'Alternating Current', hiTitle: 'प्रत्यावर्ती धारा' },
    { num: 'Ch 8', title: 'Electromagnetic Waves', hiTitle: 'वैद्युतचुंबकीय तरंगें' },
    { num: 'Ch 9', title: 'Ray Optics and Optical Instruments', hiTitle: 'किरण प्रकाशिकी एवं प्रकाशिक यंत्र' },
    { num: 'Ch 10', title: 'Wave Optics', hiTitle: 'तरंग प्रकाशिकी' },
    { num: 'Ch 11', title: 'Dual Nature of Radiation and Matter', hiTitle: 'विकिरण तथा द्रव्य की द्वैत प्रकृति' },
    { num: 'Ch 12', title: 'Atoms', hiTitle: 'परमाणु' },
    { num: 'Ch 13', title: 'Nuclei', hiTitle: 'नाभिक' },
    { num: 'Ch 14', title: 'Semiconductor Electronics', hiTitle: 'अर्धचालक इलेक्ट्रॉनिकी' },
  ],
  chem: [
    { num: 'Ch 1', title: 'Solutions', hiTitle: 'विलयन' },
    { num: 'Ch 2', title: 'Electrochemistry', hiTitle: 'वैद्युतरसायन' },
    { num: 'Ch 3', title: 'Chemical Kinetics', hiTitle: 'रासायनिक बलगतिकी' },
    { num: 'Ch 4', title: 'The d- and f-Block Elements', hiTitle: 'd एवं f ब्लॉक के तत्व' },
    { num: 'Ch 5', title: 'Coordination Compounds', hiTitle: 'उपसहसंयोजन यौगिक' },
    { num: 'Ch 6', title: 'Haloalkanes and Haloarenes', hiTitle: 'हैलोऐल्केन तथा हैलोऐरीन' },
    { num: 'Ch 7', title: 'Alcohols, Phenols and Ethers', hiTitle: 'ऐल्कोहॉल, फ़ीनॉल एवं ईथर' },
    {
      num: 'Ch 8',
      title: 'Aldehydes, Ketones and Carboxylic Acids',
      hiTitle: 'ऐल्डिहाइड, कीटोन एवं कार्बोक्सिलिक अम्ल',
    },
    { num: 'Ch 9', title: 'Amines', hiTitle: 'ऐमीन' },
    { num: 'Ch 10', title: 'Biomolecules', hiTitle: 'जैव-अणु' },
  ],
  math: [
    { num: 'Ch 1', title: 'Relations and Functions', hiTitle: 'संबंध एवं फलन' },
    { num: 'Ch 2', title: 'Inverse Trigonometric Functions', hiTitle: 'प्रतिलोम त्रिकोणमितीय फलन' },
    { num: 'Ch 3', title: 'Matrices', hiTitle: 'आव्यूह' },
    { num: 'Ch 4', title: 'Determinants', hiTitle: 'सारणिक' },
    { num: 'Ch 5', title: 'Continuity and Differentiability', hiTitle: 'सांतत्य तथा अवकलनीयता' },
    { num: 'Ch 6', title: 'Application of Derivatives', hiTitle: 'अवकलज के अनुप्रयोग' },
    { num: 'Ch 7', title: 'Integrals', hiTitle: 'समाकलन' },
    { num: 'Ch 8', title: 'Application of Integrals', hiTitle: 'समाकलनों के अनुप्रयोग' },
    { num: 'Ch 9', title: 'Differential Equations', hiTitle: 'अवकल समीकरण' },
    { num: 'Ch 10', title: 'Vector Algebra', hiTitle: 'सदिश बीजगणित' },
    { num: 'Ch 11', title: 'Three Dimensional Geometry', hiTitle: 'त्रि-विमीय ज्यामिति' },
    { num: 'Ch 12', title: 'Linear Programming', hiTitle: 'रैखिक प्रोग्रामन' },
    { num: 'Ch 13', title: 'Probability', hiTitle: 'प्रायिकता' },
  ],
  bio: [
    { num: 'Ch 1', title: 'Sexual Reproduction in Flowering Plants', hiTitle: 'पुष्पी पादपों में लैंगिक जनन' },
    { num: 'Ch 2', title: 'Human Reproduction', hiTitle: 'मानव जनन' },
    { num: 'Ch 3', title: 'Reproductive Health', hiTitle: 'जनन स्वास्थ्य' },
    { num: 'Ch 4', title: 'Principles of Inheritance and Variation', hiTitle: 'वंशागति तथा विविधता के सिद्धांत' },
    { num: 'Ch 5', title: 'Molecular Basis of Inheritance', hiTitle: 'वंशागति के आणविक आधार' },
    { num: 'Ch 6', title: 'Evolution', hiTitle: 'विकास' },
    { num: 'Ch 7', title: 'Human Health and Disease', hiTitle: 'मानव स्वास्थ्य तथा रोग' },
    { num: 'Ch 8', title: 'Microbes in Human Welfare', hiTitle: 'मानव कल्याण में सूक्ष्मजीव' },
    {
      num: 'Ch 9',
      title: 'Biotechnology: Principles and Processes',
      hiTitle: 'जैव प्रौद्योगिकी: सिद्धांत व प्रक्रम',
    },
    { num: 'Ch 10', title: 'Biotechnology and its Applications', hiTitle: 'जैव प्रौद्योगिकी एवं उसके उपयोग' },
    { num: 'Ch 11', title: 'Organisms and Populations', hiTitle: 'जीव और समष्टियाँ' },
    { num: 'Ch 12', title: 'Ecosystem', hiTitle: 'पारितंत्र' },
    { num: 'Ch 13', title: 'Biodiversity and Conservation', hiTitle: 'जैव-विविधता एवं संरक्षण' },
  ],
  acc: [
    {
      num: 'Ch 1',
      title: 'Accounting for Partnership: Basic Concepts',
      hiTitle: 'साझेदारी लेखांकन: आधारभूत अवधारणाएँ',
    },
    { num: 'Ch 2', title: 'Admission of a Partner', hiTitle: 'साझेदार का प्रवेश' },
    { num: 'Ch 3', title: 'Retirement / Death of a Partner', hiTitle: 'साझेदार की सेवानिवृत्ति / मृत्यु' },
    { num: 'Ch 4', title: 'Dissolution of Partnership Firm', hiTitle: 'साझेदारी फर्म का विघटन' },
    { num: 'Ch 5', title: 'Accounting for Share Capital', hiTitle: 'अंश पूँजी के लिए लेखांकन' },
    { num: 'Ch 6', title: 'Issue and Redemption of Debentures', hiTitle: 'ऋणपत्रों का निर्गमन एवं मोचन' },
    { num: 'Ch 7', title: 'Financial Statements of a Company', hiTitle: 'कंपनी के वित्तीय विवरण' },
    { num: 'Ch 8', title: 'Analysis of Financial Statements', hiTitle: 'वित्तीय विवरणों का विश्लेषण' },
    { num: 'Ch 9', title: 'Accounting Ratios', hiTitle: 'लेखांकन अनुपात' },
    { num: 'Ch 10', title: 'Cash Flow Statement', hiTitle: 'रोकड़ प्रवाह विवरण' },
  ],
  bst: [
    { num: 'Ch 1', title: 'Nature and Significance of Management', hiTitle: 'प्रबंध की प्रकृति एवं महत्व' },
    { num: 'Ch 2', title: 'Principles of Management', hiTitle: 'प्रबंध के सिद्धांत' },
    { num: 'Ch 3', title: 'Business Environment', hiTitle: 'व्यावसायिक पर्यावरण' },
    { num: 'Ch 4', title: 'Planning', hiTitle: 'नियोजन' },
    { num: 'Ch 5', title: 'Organising', hiTitle: 'संगठन' },
    { num: 'Ch 6', title: 'Staffing', hiTitle: 'नियुक्तिकरण' },
    { num: 'Ch 7', title: 'Directing', hiTitle: 'निर्देशन' },
    { num: 'Ch 8', title: 'Controlling', hiTitle: 'नियंत्रण' },
    { num: 'Ch 9', title: 'Financial Management', hiTitle: 'वित्तीय प्रबंध' },
    { num: 'Ch 10', title: 'Marketing', hiTitle: 'विपणन' },
    { num: 'Ch 11', title: 'Consumer Protection', hiTitle: 'उपभोक्ता संरक्षण' },
  ],
  eco: [
    { num: 'Mac 1', title: 'Introduction to Macroeconomics', hiTitle: 'समष्टि अर्थशास्त्र का परिचय' },
    { num: 'Mac 2', title: 'National Income Accounting', hiTitle: 'राष्ट्रीय आय का लेखांकन' },
    { num: 'Mac 3', title: 'Money and Banking', hiTitle: 'मुद्रा और बैंकिंग' },
    { num: 'Mac 4', title: 'Determination of Income and Employment', hiTitle: 'आय और रोजगार का निर्धारण' },
    { num: 'Mac 5', title: 'Government Budget and the Economy', hiTitle: 'सरकारी बजट एवं अर्थव्यवस्था' },
    { num: 'Mac 6', title: 'Open Economy Macroeconomics', hiTitle: 'खुली अर्थव्यवस्था: समष्टि अर्थशास्त्र' },
    {
      num: 'IED 1',
      title: 'Indian Economy on the Eve of Independence',
      hiTitle: 'स्वतंत्रता की पूर्व संध्या पर भारतीय अर्थव्यवस्था',
    },
    { num: 'IED 2', title: 'Indian Economy 1950–1990', hiTitle: 'भारतीय अर्थव्यवस्था 1950–1990' },
    {
      num: 'IED 3',
      title: 'Liberalisation, Privatisation & Globalisation',
      hiTitle: 'उदारीकरण, निजीकरण एवं वैश्वीकरण',
    },
    {
      num: 'IED 4',
      title: 'Human Capital Formation & Rural Dev',
      hiTitle: 'मानव पूँजी निर्माण एवं ग्रामीण विकास',
    },
    { num: 'IED 5', title: 'Employment & Sustainable Development', hiTitle: 'रोजगार एवं धारणीय विकास' },
    { num: 'IED 6', title: 'India and its Neighbours', hiTitle: 'भारत और इसके पड़ोसी देश' },
  ],
  hist: [
    { num: 'Ch 1', title: 'Bricks, Beads and Bones', hiTitle: 'ईंटें, मनके तथा अस्थियाँ' },
    { num: 'Ch 2', title: 'Kings, Farmers and Towns', hiTitle: 'राजा, किसान और नगर' },
    { num: 'Ch 3', title: 'Kinship, Caste and Class', hiTitle: 'बंधुत्व, जाति तथा वर्ग' },
    { num: 'Ch 4', title: 'Thinkers, Beliefs and Buildings', hiTitle: 'विचारक, विश्वास और इमारतें' },
    { num: 'Ch 5', title: 'Through the Eyes of Travellers', hiTitle: 'यात्रियों के नज़रिये' },
    { num: 'Ch 6', title: 'Bhakti-Sufi Traditions', hiTitle: 'भक्ति-सूफी परंपराएँ' },
    { num: 'Ch 7', title: 'An Imperial Capital: Vijayanagara', hiTitle: 'एक साम्राज्य की राजधानी: विजयनगर' },
    { num: 'Ch 8', title: 'Peasants, Zamindars and the State', hiTitle: 'किसान, ज़मींदार और राज्य' },
    { num: 'Ch 9', title: 'Colonialism and the Countryside', hiTitle: 'उपनिवेशवाद और देहात' },
    { num: 'Ch 10', title: 'Rebels and the Raj', hiTitle: 'विद्रोही और राज' },
    { num: 'Ch 11', title: 'Mahatma Gandhi & Nationalist Movement', hiTitle: 'महात्मा गांधी और राष्ट्रीय आंदोलन' },
    { num: 'Ch 12', title: 'Framing the Constitution', hiTitle: 'संविधान का निर्माण' },
  ],
  geo: [
    { num: 'Hum 1', title: 'Human Geography: Nature and Scope', hiTitle: 'मानव भूगोल: प्रकृति एवं विषय क्षेत्र' },
    { num: 'Hum 2', title: 'The World Population', hiTitle: 'विश्व जनसंख्या' },
    { num: 'Hum 3', title: 'Human Development', hiTitle: 'मानव विकास' },
    {
      num: 'Hum 4',
      title: 'Primary, Secondary & Tertiary Activities',
      hiTitle: 'प्राथमिक, द्वितीयक एवं तृतीयक क्रियाएँ',
    },
    { num: 'Hum 5', title: 'Transport, Communication & Trade', hiTitle: 'परिवहन, संचार एवं व्यापार' },
    { num: 'Ind 1', title: 'Population: Distribution & Growth', hiTitle: 'जनसंख्या: वितरण, घनत्व एवं वृद्धि' },
    { num: 'Ind 2', title: 'Human Settlements & Land Resources', hiTitle: 'मानव बस्तियाँ एवं भूसंसाधन' },
    { num: 'Ind 3', title: 'Water, Mineral and Energy Resources', hiTitle: 'जल, खनिज तथा ऊर्जा संसाधन' },
    {
      num: 'Ind 4',
      title: 'Planning & Sustainable Development',
      hiTitle: 'भारत के संदर्भ में नियोजन एवं सतत पोषणीय विकास',
    },
    {
      num: 'Ind 5',
      title: 'Geographical Perspective on Selected Issues',
      hiTitle: 'भौगोलिक परिप्रेक्ष्य में चयनित मुद्दे',
    },
  ],
  pol: [
    { num: 'W 1', title: 'The End of Bipolarity', hiTitle: 'दो ध्रुवीयता का अंत' },
    { num: 'W 2', title: 'Contemporary Centres of Power', hiTitle: 'सत्ता के समकालीन केंद्र' },
    { num: 'W 3', title: 'Contemporary South Asia', hiTitle: 'समकालीन दक्षिण एशिया' },
    { num: 'W 4', title: 'International Organisations', hiTitle: 'अंतर्राष्ट्रीय संगठन' },
    {
      num: 'W 5',
      title: 'Security & Environment in World Politics',
      hiTitle: 'समकालीन विश्व में सुरक्षा एवं पर्यावरण',
    },
    { num: 'W 6', title: 'Globalisation', hiTitle: 'वैश्वीकरण' },
    { num: 'I 1', title: 'Challenges of Nation Building', hiTitle: 'राष्ट्र निर्माण की चुनौतियाँ' },
    { num: 'I 2', title: 'Era of One-Party Dominance', hiTitle: 'एक दल के प्रभुत्व का दौर' },
    { num: 'I 3', title: 'Politics of Planned Development', hiTitle: 'नियोजित विकास की राजनीति' },
    { num: 'I 4', title: "India's External Relations", hiTitle: 'भारत के विदेश संबंध' },
    { num: 'I 5', title: 'The Crisis of Democratic Order', hiTitle: 'लोकतांत्रिक व्यवस्था का संकट' },
    { num: 'I 6', title: 'Recent Developments in Indian Politics', hiTitle: 'भारतीय राजनीति: नए बदलाव' },
  ],
  soc: [
    {
      num: 'Ind 1',
      title: 'Demographic Structure of Indian Society',
      hiTitle: 'भारतीय समाज की जनसांख्यिकीय संरचना',
    },
    {
      num: 'Ind 2',
      title: 'Social Institutions: Continuity & Change',
      hiTitle: 'सामाजिक संस्थाएँ: निरंतरता एवं परिवर्तन',
    },
    {
      num: 'Ind 3',
      title: 'Patterns of Social Inequality & Exclusion',
      hiTitle: 'सामाजिक विषमता एवं बहिष्कार के स्वरूप',
    },
    { num: 'Ind 4', title: 'Challenges of Cultural Diversity', hiTitle: 'सांस्कृतिक विविधता की चुनौतियाँ' },
    { num: 'Chg 1', title: 'Structural & Cultural Change', hiTitle: 'संरचनात्मक एवं सांस्कृतिक परिवर्तन' },
    { num: 'Chg 2', title: 'Social Movements', hiTitle: 'सामाजिक आंदोलन' },
  ],
  eng: [
    { num: 'Ch 1', title: 'The Last Lesson', hiTitle: 'अंतिम पाठ (Flamingo)' },
    { num: 'Ch 2', title: 'Lost Spring', hiTitle: 'खोया हुआ बसंत (Flamingo)' },
    { num: 'Ch 3', title: 'Deep Water', hiTitle: 'गहरा पानी (Flamingo)' },
    { num: 'Ch 4', title: 'The Rattrap', hiTitle: 'चूहेदानी (Flamingo)' },
    { num: 'Ch 5', title: 'Indigo', hiTitle: 'नील (Indigo)' },
    { num: 'Ch 6', title: 'Poets and Pancakes', hiTitle: 'कवि और पैनकेक (Flamingo)' },
    { num: 'Ch 7', title: 'The Interview', hiTitle: 'साक्षात्कार (Flamingo)' },
    { num: 'Ch 8', title: 'Going Places', hiTitle: 'सपनों की दुनिया (Flamingo)' },
    { num: 'Poems', title: 'Flamingo: Complete Poetry', hiTitle: 'काव्य खंड (Flamingo Poetry)' },
    { num: 'Supp', title: 'Vistas: Supplementary Reader', hiTitle: 'पूरक पाठ्यपुस्तक (Vistas)' },
    { num: 'Gram', title: 'Reading, Notice, Letter & Article', hiTitle: 'पठन एवं लेखन कौशल' },
  ],
  hin: [
    { num: 'खंड 1', title: 'Gadya Khand (Aroh)', hiTitle: 'गद्य खंड (आरोह)' },
    { num: 'खंड 2', title: 'Padya Khand (Aroh)', hiTitle: 'काव्य खंड (आरोह)' },
    { num: 'खंड 3', title: 'Vitan / Khandkavya', hiTitle: 'वितान / खंडकाव्य' },
    { num: 'खंड 4', title: 'Vyakaran & Nibandh', hiTitle: 'व्याकरण एवं निबंध' },
  ],
  cs: [
    { num: 'Unit 1', title: 'Python Functions, Files & Stacks', hiTitle: 'पायथन फ़ंक्शन, फ़ाइल एवं स्टैक' },
    { num: 'Unit 2', title: 'Computer Networks', hiTitle: 'कंप्यूटर नेटवर्क' },
    { num: 'Unit 3', title: 'SQL & Database Connectivity', hiTitle: 'SQL एवं डेटाबेस कनेक्टिविटी' },
  ],
};

export const SYLLABUS_CATALOG: Record<string, SubjectChapterMap> = {
  'Class 9': CLASS_9_SYLLABUS,
  'Class 10': CLASS_10_SYLLABUS,
  'Class 11': CLASS_11_SYLLABUS,
  'Class 12': CLASS_12_SYLLABUS,
};

export function getSyllabusChapters(classLevel: string, subjectId: string): SyllabusChapterPreset[] {
  if (!classLevel || !subjectId) return [];
  if (classLevel === 'Dropper') {
    const c11 = (CLASS_11_SYLLABUS[subjectId] || []).map((c) => ({
      ...c,
      num: `11 · ${c.num}`,
    }));
    const c12 = (CLASS_12_SYLLABUS[subjectId] || []).map((c) => ({
      ...c,
      num: `12 · ${c.num}`,
    }));
    return [...c11, ...c12];
  }
  return SYLLABUS_CATALOG[classLevel]?.[subjectId] || [];
}

// Map featured sample chapters from DEFAULT_DATA onto their exact NCERT catalog slots to avoid duplicates
const FEATURED_SLOT_IDS: Record<string, string> = {
  'JEE|Class 12|phy|Ch 9': 'phy-1',
  'UP Board|Class 12|phy|Ch 1': 'phy-2',
  'NEET|Class 12|chem|Ch 3': 'chem-1',
  'JEE|Class 12|math|Ch 7': 'math-1',
  'NEET|Class 12|bio|Ch 5': 'bio-1',
  'UP Board|Class 10|sci|Ch 9': 'sci-10-1',
};

const SENIOR_CLASSES = new Set(['Class 11', 'Class 12']);
const JEE_SUBJECTS = ['phy', 'chem', 'math'] as const;
const NEET_SUBJECTS = ['phy', 'chem', 'bio'] as const;

let cachedBaseChapters: Chapter[] | null = null;
let cachedCatalogIds: Set<string> | null = null;

function buildBaseCatalogChapters(): Chapter[] {
  if (cachedBaseChapters) return cachedBaseChapters;

  const sampleById = new Map(DEFAULT_DATA.chapters.map((c) => [c.id, c]));
  const subjectNameById = new Map(DEFAULT_DATA.subjects.map((s) => [s.id, s.name]));
  const chapters: Chapter[] = [];
  const usedSampleIds = new Set<string>();

  const pushChapter = (
    slotKey: string,
    defaultId: string,
    meta: {
      subjectId: string;
      board: string;
      classLevel: string;
      stream: string;
      examFocus: string;
      tag: 'Board' | 'Important';
      preset: SyllabusChapterPreset;
    },
  ) => {
    const featuredId = FEATURED_SLOT_IDS[slotKey];
    const id = featuredId || defaultId;
    const sample = featuredId ? sampleById.get(featuredId) : undefined;
    if (featuredId) usedSampleIds.add(featuredId);

    const subjName = subjectNameById.get(meta.subjectId) || meta.subjectId.toUpperCase();
    const boardLabel = meta.board === 'All' ? meta.examFocus : `${meta.board} · ${meta.examFocus}`;

    chapters.push({
      id,
      subjectId: meta.subjectId,
      board: meta.board,
      classLevel: meta.classLevel,
      stream: meta.stream,
      examFocus: meta.examFocus,
      tag: sample?.tag || meta.tag,
      published: true,
      num: meta.preset.num,
      title: meta.preset.title,
      hiTitle: meta.preset.hiTitle,
      duration: '',
      summary:
        sample?.summary ||
        `${meta.classLevel} (${boardLabel}) · ${subjName} — ${meta.preset.title} (${meta.preset.hiTitle}). Chapter title from the syllabus catalog; notes, PDF, video, audio and MCQs have not been uploaded yet.`,
      formulas: sample?.formulas || [],
      pdfUrl: sample?.pdfUrl || '',
      formulaPdfUrl: sample?.formulaPdfUrl || '',
      imageUrl: sample?.imageUrl || '',
      videoTitle: '',
      videoUrl: '',
      audioTitle: '',
      audioUrl: '',
      audioLength: '',
    });
  };

  for (const classLevel of ['Class 9', 'Class 10', 'Class 11', 'Class 12'] as const) {
    const map = SYLLABUS_CATALOG[classLevel];
    if (!map) continue;
    const clsSlug = classLevel.toLowerCase().replace(/\s+/g, '');
    const isSenior = SENIOR_CLASSES.has(classLevel);

    // 1. Strict Board tracks (separate CBSE and UP Board IDs so Admin can attach separate PDFs/videos)
    for (const board of ['CBSE', 'UP Board'] as const) {
      const boardSlug = board.toLowerCase().replace(/\s+/g, '');
      for (const [subjectId, presets] of Object.entries(map)) {
        for (const preset of presets) {
          const numSlug = preset.num.toLowerCase().replace(/[^a-z0-9]+/g, '');
          pushChapter(
            `${board}|${classLevel}|${subjectId}|${preset.num}`,
            `ch-${boardSlug}-${clsSlug}-${subjectId}-${numSlug}`,
            {
              subjectId,
              board,
              classLevel,
              stream: isSenior ? 'All' : '',
              examFocus: 'Boards',
              tag: 'Board',
              preset,
            },
          );
        }
      }
    }

    // 2. Strict JEE track (Class 11 & 12 PCM; also visible to Dropper JEE)
    if (isSenior) {
      for (const subjectId of JEE_SUBJECTS) {
        const presets = map[subjectId] || [];
        for (const preset of presets) {
          const numSlug = preset.num.toLowerCase().replace(/[^a-z0-9]+/g, '');
          pushChapter(
            `JEE|${classLevel}|${subjectId}|${preset.num}`,
            `ch-jee-${clsSlug}-${subjectId}-${numSlug}`,
            {
              subjectId,
              board: 'All',
              classLevel,
              stream: 'PCM',
              examFocus: 'JEE',
              tag: 'Important',
              preset,
            },
          );
        }
      }

      // 3. Strict NEET track (Class 11 & 12 PCB; also visible to Dropper NEET)
      for (const subjectId of NEET_SUBJECTS) {
        const presets = map[subjectId] || [];
        for (const preset of presets) {
          const numSlug = preset.num.toLowerCase().replace(/[^a-z0-9]+/g, '');
          pushChapter(
            `NEET|${classLevel}|${subjectId}|${preset.num}`,
            `ch-neet-${clsSlug}-${subjectId}-${numSlug}`,
            {
              subjectId,
              board: 'All',
              classLevel,
              stream: 'PCB',
              examFocus: 'NEET',
              tag: 'Important',
              preset,
            },
          );
        }
      }
    }
  }

  for (const sample of DEFAULT_DATA.chapters) {
    if (!usedSampleIds.has(sample.id)) chapters.push(sample);
  }

  cachedBaseChapters = chapters;
  cachedCatalogIds = new Set(chapters.map((c) => c.id));
  return cachedBaseChapters;
}

export function isCatalogChapterId(id: string): boolean {
  if (!cachedCatalogIds) buildBaseCatalogChapters();
  return cachedCatalogIds?.has(id) ?? false;
}

/**
 * Always guarantees all 16 Class 9–12 / Stream subjects are present,
 * while letting remote Supabase or Admin Panel edits override by id.
 */
export function mergeAllSubjects(customSubjects: Subject[] = []): Subject[] {
  const map = new Map<string, Subject>();
  for (const s of DEFAULT_DATA.subjects) map.set(s.id, s);
  for (const s of customSubjects) map.set(s.id, s);
  return Array.from(map.values());
}

/**
 * Returns the complete auto-seeded Class 9–12 / Board / Stream / JEE / NEET chapter catalog
 * merged with any Supabase or Admin Panel overrides (remote/admin entries always win by id).
 */
export function buildFullSyllabusChapters(customChapters: Chapter[] = []): Chapter[] {
  const base = buildBaseCatalogChapters();
  if (!customChapters || customChapters.length === 0) return base;

  const overrideMap = new Map<string, Chapter>();
  for (const ch of customChapters) overrideMap.set(ch.id, ch);

  const seenIds = new Set<string>();
  const merged: Chapter[] = [];
  for (const ch of base) {
    seenIds.add(ch.id);
    const ov = overrideMap.get(ch.id);
    merged.push(ov ? { ...ch, ...ov } : ch);
  }
  const extras: Chapter[] = [];
  for (const ch of customChapters) {
    if (!seenIds.has(ch.id)) extras.push(ch);
  }
  return extras.length > 0 ? [...extras, ...merged] : merged;
}

/**
 * Stable identity of a chapter across Board / JEE / NEET copies of the same NCERT unit.
 * Used so a student sees each chapter once with all matched exam tags, not 2-3 duplicate rows.
 */
export function getMasterChapterKey(ch: Chapter): string {
  const norm = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097F]+/g, '');
  return `${ch.subjectId}|${ch.classLevel}|${norm(ch.num)}|${norm(ch.title)}`;
}

/**
 * Returns the deduplicated, track-filtered chapter list for one student.
 * Each chapter appears once, carrying every exam it belongs to in `matchedExams`.
 */
export function getStudentChapters(allChapters: Chapter[], user: TrackUser): Chapter[] {
  const activeExams = getActiveExams(user);
  const groups = new Map<string, Chapter[]>();
  for (const ch of allChapters) {
    if (
      !chapterMatchesTrack(
        ch,
        user.selectedBoard,
        user.selectedClass,
        user.selectedStream,
        user.selectedExam,
        activeExams,
      )
    ) {
      continue;
    }
    const key = getMasterChapterKey(ch);
    const bucket = groups.get(key);
    if (bucket) bucket.push(ch);
    else groups.set(key, [ch]);
  }
  const out: Chapter[] = [];
  for (const [key, bucket] of groups.entries()) {
    const representative =
      bucket.find((c) => hasChapterContent(c)) ||
      bucket.find((c) => c.board === user.selectedBoard) ||
      bucket[0];
    const matchedExams = Array.from(new Set(bucket.map((c) => c.examFocus || 'Boards')));
    out.push({
      ...representative,
      masterKey: key,
      matchedExams,
      aliasIds: bucket.map((c) => c.id),
    });
  }
  return out;
}
