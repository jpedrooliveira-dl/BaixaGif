Português · English · Español · Français · 日本語 · Deutsch · हिन्दी ([Português](README.md) · [English](README.en.md) · [Español](README.es.md) · [Français](README.fr.md) · [日本語](README.ja.md) · [Deutsch](README.de.md) · [हिन्दी](README.hi.md))

# BaixaGif

X/Twitter की सार्वजनिक पोस्ट से फ़ोटो, MP4 वीडियो और GIF डाउनलोड करने वाली पुर्तगाली भाषा की साइट। लॉगिन या पासवर्ड की ज़रूरत नहीं है। पोस्ट का लिंक पेस्ट करें, प्रीव्यू देखें और डाउनलोड का तरीका चुनें।

वीडियो MP4 फ़ॉर्मैट में दिए जाते हैं, जो फ़ोन की गैलरी के साथ काम करता है—भले ही मूल वीडियो में ऑडियो ट्रैक न हो।

## कैसे चलाएँ

ज़रूरतें: Node.js 20 या नया और PATH में ffmpeg/ffprobe।

```bash
npm install
npm start
```

http://localhost:3000 खोलें, X की सार्वजनिक पोस्ट का लिंक पेस्ट करें और डाउनलोड दबाएँ।

टेस्ट: npm test

## डिप्लॉयमेंट

रिपॉज़िटरी में ffmpeg वाला Dockerfile शामिल है। इसे Render पर Docker Web Service के रूप में Free इंस्टेंस में मुफ़्त डिप्लॉय किया जा सकता है।

## यह कैसे काम करता है

सर्वर पोस्ट का मीडिया पाने के लिए सार्वजनिक FxEmbed/FxTwitter API से जानकारी लेता है। केवल X/Twitter की सार्वजनिक पोस्ट के लिंक स्वीकार किए जाते हैं और फ़ाइलें सिर्फ़ X के मीडिया डोमेन से आती हैं। निजी या हटाई गई पोस्ट अनुपलब्ध दिखाई देती हैं।

डाउनलोड की गई फ़ाइलों का उपयोग प्रकाशक के अधिकारों का सम्मान करते हुए करें।

## लाइसेंस

CC BY-NC 4.0: आप इसे देख, समझ और संपादित कर सकते हैं, लेकिन बेच या व्यावसायिक उद्देश्यों के लिए उपयोग नहीं कर सकते। LICENSE फ़ाइल देखें।

## लेखक

João Pedro (Gertekne) — वेबसाइट: https://joaopedrooliveira.vercel.app · GitHub: https://github.com/jpedrooliveira-dl · Instagram: https://www.instagram.com/joaopedroodl/ · X: https://x.com/Joaopedro26dev
