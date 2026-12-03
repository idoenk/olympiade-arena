/**
 * Context-aware, non-repeating randomized speech generator for `.explorer-speech`.
 * Supports Indonesian (id-ID) for Math Rocket / Science Lab and English (en-US)
 * for English Quest, covering first-question intros, previous-answer transitions,
 * streak/near-finish hype, final-question motivation, ready-to-check cues, and
 * immediate post-answer reactions.
 */

const ID_POOLS = {
  first: {
    base: [
      () => "Soal pertama! Jawab pertanyaan di bawah ini ya.",
      () => "Soal ke-1! Ayo baca baik-baik dan jawab dengan tepat.",
      () => "Soal pertama dimulai! Pilih jawaban terbaikmu ya.",
      () => "Yuk mulai dari soal ke-1! Kamu pasti bisa!",
      () => "Siap beraksi? Ini soal pertama, kerjakan pelan-pelan ya."
    ],
    math: [
      () => "Roket siap meluncur! Ayo jawab soal pertama!",
      () => "Soal ke-1! Nyalakan mesin roketmu dengan jawaban tepat!"
    ],
    science: [
      () => "Eksperimen dimulai! Ayo pecahkan soal ke-1!",
      () => "Soal pertama! Amati baik-baik seperti ilmuwan cilik ya!"
    ]
  },
  lastAfterCorrect: {
    base: [
      () => "Soal terakhir! Jawab pertanyaan di bawah ini untuk meraih bintang!",
      () => "Keren! Ini soal terakhir, yuk tuntaskan untuk meraih bintang!",
      () => "Super! Satu langkah lagi — jawab soal terakhir ini ya!"
    ],
    math: [
      () => "Cihuuy! Soal terakhir sebelum roket mendarat dan meraih bintang!"
    ],
    science: [
      () => "Hebat! Satu eksperimen terakhir untuk meraih bintang!"
    ]
  },
  lastAfterWrong: {
    base: [
      () => "Tidak apa-apa! Ini soal terakhir, yuk fokus untuk meraih bintang!",
      () => "Belum tepat tadi, tapi masih ada soal terakhir! Ayo semangat!",
      () => "Soal terakhir! Pelan-pelan ya, kamu pasti bisa menutup misi dengan keren!",
      () => "Ayo bangkit di soal terakhir! Jawab dengan teliti untuk meraih bintang!"
    ]
  },
  afterCorrect: {
    base: [
      ({ n }) => `Keren! Ayo sekarang soal ke-${n}!`,
      () => "Super! Kamu semakin mahir. Ayo semangat!",
      () => "Mantaaab! Phiu.. phiu..",
      ({ n }) => `Hebat! Yuk lanjut ke soal ke-${n} ya!`,
      () => "Wah, pintar sekali! Siap jawab soal berikutnya?",
      ({ n }) => `Tepat sekali! Ayo taklukkan soal ke-${n}!`,
      () => "Jagoan! Teruskan semangatmu di soal ini ya!",
      () => "Yes! Jawabanmu tadi mantap. Yuk lanjut!",
      ({ n }) => `Brilian! Sekarang giliran soal ke-${n}!`,
      () => "Keren banget! Semangatmu luar biasa, yuk lanjut!"
    ],
    streak: [
      ({ n, streak }) => `Wuih, ${streak} benar beruntun! Ayo lanjut ke soal ke-${n}!`,
      ({ streak }) => `Luar biasa! Sudah ${streak} benar berturut-turut, pertahankan ya!`
    ],
    math: [
      ({ n }) => `Wuuush! Roketmu melesat ke soal ke-${n}!`
    ],
    mathNearFinish: [
      () => "Cihuuy! Sedikit lagi roketnya sampai!",
      ({ n }) => `Cihuuy! Roket hampir mendarat, yuk jawab soal ke-${n}!`
    ],
    science: [
      ({ n }) => `Eureka! Eksperimenmu sukses, lanjut soal ke-${n}!`
    ],
    scienceNearFinish: [
      () => "Cihuuy! Sedikit lagi eksperimenmu tuntas!",
      ({ n }) => `Hampir selesai! Yuk pecahkan soal ke-${n}!`
    ]
  },
  afterWrong: {
    base: [
      ({ n }) => `Tidak apa-apa. Nanti dipelajari lagi ya. Yuk lanjut soal ke-${n}!`,
      ({ n }) => `Uhm belum benar. Belajar lagi ya. Berikutnya soal ke-${n}!`,
      () => "Wah masih salah. Tidak apa. Lanjut ya!",
      ({ n }) => `Santai saja, salah itu bagian dari belajar. Ayo coba soal ke-${n}!`,
      () => "Belum tepat tadi, tapi kamu pasti bisa di soal berikutnya!",
      ({ n }) => `Tetap semangat ya! Yuk fokus ke soal ke-${n}!`,
      () => "Nggak apa-apa kok! Baca pelan-pelan soal ini ya.",
      ({ n }) => `Hampir ketemu tadi! Yuk balas di soal ke-${n}!`,
      ({ n }) => `Ayo bangkit! Soal ke-${n} menantimu!`
    ]
  },
  readySequence: [
    ({ btn }) => `Pilihan sudah lengkap! Yuk tekan "${btn}"!`,
    ({ btn }) => `Semua kotak sudah terisi! Ayo tekan "${btn}".`,
    ({ btn }) => `Susunanmu sudah lengkap! Klik "${btn}" ya.`,
    ({ btn }) => `Sudah penuh semua! Yuk periksa dengan menekan "${btn}"!`
  ],
  readyMultiSelect: [
    ({ btn }) => `Kalau pilihanmu sudah lengkap, yuk tekan "${btn}"!`,
    ({ btn }) => `Sudah selesai memilih semua yang tepat? Tekan "${btn}" ya!`,
    ({ btn }) => `Yakin dengan pilihanmu? Yuk klik "${btn}"!`
  ],
  feedbackCorrect: {
    base: [
      () => "Hebat! Jawabanmu tepat sekali!",
      () => "Benar! Kerja bagus!"
    ],
    math: [
      () => "Hebat! Jawabanmu tepat, roket meluncur makin cepat!",
      () => "Mantap! Mesin roket makin ngebut berkat jawabanmu!",
      () => "Benar sekali! Sinar matematikamu super kuat!",
      () => "Keren! Roketmu terbang makin tinggi!"
    ],
    science: [
      () => "Keren! Eksperimen sainsmu berhasil dengan tepat!",
      () => "Eureka! Jawabanmu tepat seperti ilmuwan hebat!",
      () => "Mantap! Hasil pengamatanmu akurat sekali!",
      () => "Super! Ramuan sainsmu menyala terang!"
    ]
  },
  feedbackCorrectRetry: [
    () => "Bagus! Akhirnya ketemu jawaban yang tepat!",
    () => "Mantap, pantang menyerah! Jawabanmu sekarang benar!",
    () => "Hebat! Kamu berhasil belajar dan menemukan jawaban yang pas!"
  ],
  feedbackRetry: [
    () => "Belum tepat, ayo coba lagi! Perhatikan baik-baik ya.",
    () => "Ups, belum pas! Pelan-pelan ya, coba pikirkan sekali lagi.",
    () => "Hampir ketemu! Ayo cek soalnya baik-baik dan coba lagi.",
    () => "Jangan menyerah! Baca soalnya pelan-pelan, kamu pasti bisa!",
    () => "Kurang pas sedikit! Yuk perhatikan detailnya dan coba lagi."
  ],
  feedbackGiveUp: [
    () => "Tidak apa-apa! Lihat kunci jawaban dan penjelasannya di kartu, lalu tekan Selanjutnya.",
    () => "Santai saja, belajar itu butuh proses! Baca penjelasannya dulu ya, lalu klik Selanjutnya.",
    () => "Bagus sudah berani mencoba! Pelajari penjelasan di bawah, lalu lanjut dengan Selanjutnya."
  ],
  feedbackOutOfHearts: [
    () => "Nyawamu sudah habis! Yuk baca penjelasan di kartu dulu, lalu tekan Lihat Hasil.",
    () => "Kesempatan nyawa habis untuk sesi ini. Baca penjelasannya dulu ya, lalu klik Lihat Hasil!"
  ],
  feedbackWrong: [
    () => "Belum tepat! Baca penjelasan di kartu supaya makin paham, lalu tekan Selanjutnya ya.",
    () => "Ups, belum pas! Yuk pelajari penjelasan di kartu dulu, kalau sudah klik Selanjutnya.",
    () => "Hampir benar! Intip penjelasan di bawah biar makin paham, lalu tekan Selanjutnya."
  ]
};

const EN_POOLS = {
  first: {
    base: [
      () => "Question 1! Answer the question below.",
      () => "First question! Read carefully and pick the best answer.",
      () => "Here we go — question 1! You've got this!",
      () => "Adventure starts! Let's solve the first question!",
      () => "Ready, explorer? Let's kick off with question 1!",
      () => "Question 1 is up! Take your time and give it your best!"
    ]
  },
  lastAfterCorrect: {
    base: [
      () => "Last question! Answer this one to earn your stars!",
      () => "Awesome! Final question ahead — let's grab those stars!",
      () => "Super! One last step to claim the Island Gem and stars!",
      () => "Woohoo! Final question — finish strong to win your stars!"
    ]
  },
  lastAfterWrong: {
    base: [
      () => "No worries! This is the last question — focus and earn your stars!",
      () => "Almost had that last one! Let's finish strong on the final question!",
      () => "Last question! Take a deep breath — you can end this quest great!",
      () => "Keep your chin up! One final question left to shine!"
    ]
  },
  afterCorrect: {
    base: [
      ({ n }) => `Awesome! Now let's try question ${n}!`,
      () => "Super! You're getting better and better. Keep it up!",
      () => "Woohoo! Zoom... zoom...!",
      ({ n }) => `Great job! Onward to question ${n}!`,
      () => "So smart! Ready for the next challenge?",
      ({ n }) => `Spot on! Let's conquer question ${n}!`,
      () => "Way to go, explorer! Keep that energy going!",
      () => "Nice one! Let's keep moving!",
      ({ n }) => `Brilliant! Question ${n} is all yours!`,
      () => "Fantastic! You're on fire — let's keep going!"
    ],
    streak: [
      ({ n, streak }) => `Whoa, ${streak} in a row! Let's crush question ${n}!`,
      ({ streak }) => `Amazing! That's a ${streak}-answer streak — keep rolling!`
    ],
    englishNearFinish: [
      () => "Woohoo! The Island Gem is almost in sight!",
      ({ n }) => `Almost at the treasure! Here comes question ${n}!`
    ]
  },
  afterWrong: {
    base: [
      ({ n }) => `That's okay! We'll learn it together. Let's try question ${n}!`,
      ({ n }) => `Hmm, not quite right. Keep learning! Next up, question ${n}!`,
      () => "Oops, still not quite. No worries — let's keep going!",
      ({ n }) => `No problem, mistakes help us grow. Ready for question ${n}?`,
      () => "Not quite last time, but you've got the next one!",
      ({ n }) => `Stay positive! Let's focus on question ${n}!`,
      () => "It's totally fine! Read this one nice and slowly.",
      ({ n }) => `Nice try! Let's bounce back on question ${n}!`,
      ({ n }) => `You can do this! Question ${n} is waiting for you!`
    ]
  },
  readySequence: [
    ({ btn }) => `All choices are in! Tap "${btn}"!`,
    ({ btn }) => `Every slot is filled! Go ahead and press "${btn}".`,
    ({ btn }) => `Your answer is complete! Hit "${btn}" now.`,
    ({ btn }) => `All set! Let's tap "${btn}" to see how you did!`
  ],
  readyMultiSelect: [
    ({ btn }) => `Once you've picked all the right ones, tap "${btn}"!`,
    ({ btn }) => `All done picking? Press "${btn}" when you're ready!`,
    ({ btn }) => `Happy with your choices? Hit "${btn}"!`
  ],
  feedbackCorrect: {
    base: [
      () => "Awesome job! You're one step closer to the Island Gem!",
      () => "Spot on! Your island trail is glowing bright!",
      () => "Great answer! Way to go, explorer!",
      () => "Super smart! You nailed that one!"
    ]
  },
  feedbackCorrectRetry: [
    () => "Nice persistence! You stuck with it and found the right answer!",
    () => "Awesome comeback! You figured out the right answer!",
    () => "Way to keep trying! That's the right one!"
  ],
  feedbackRetry: [
    () => "Not quite — try again! Look closely and think carefully.",
    () => "Oops, not that one! Take your time and give it another try.",
    () => "Almost! Read the question carefully and try again.",
    () => "Don't give up! Look closely — you've got another shot!",
    () => "Hmm, try once more! Check the details carefully."
  ],
  feedbackGiveUp: [
    () => "That's okay! Check the answer and explanation on the card, then tap Next.",
    () => "No worries — learning takes practice! Read the explanation below, then hit Next.",
    () => "Good effort trying! Review the answer below, then press Next when you're ready."
  ],
  feedbackOutOfHearts: [
    () => "Out of hearts! Read the explanation on the card first, then tap See Results.",
    () => "No hearts left for this round. Check the explanation below, then press See Results!"
  ],
  feedbackWrong: [
    () => "Good try! Read the explanation on the card to learn why, then tap Next.",
    () => "Not quite! Check the explanation below, and press Next when you're ready.",
    () => "Nice effort! Review the explanation on the card, then continue with Next."
  ]
};

function resolveLocale(subject, lang) {
  if (typeof lang === "string" && lang.toLowerCase().startsWith("en")) {
    return "en-US";
  }
  if (typeof lang === "string" && lang.toLowerCase().startsWith("id")) {
    return "id-ID";
  }
  return subject === "english" ? "en-US" : "id-ID";
}

export class ExplorerSpeech {
  constructor({ subject = "math", lang = null, rng = Math.random } = {}) {
    this.subject = subject;
    this.locale = resolveLocale(subject, lang);
    this.rng = rng;
    this.lastPick = new Map();
    this.lastText = "";
  }

  reset() {
    this.lastPick.clear();
    this.lastText = "";
  }

  _pools() {
    return this.locale === "en-US" ? EN_POOLS : ID_POOLS;
  }

  _pick(poolKey, builders, ctx = {}) {
    if (!Array.isArray(builders) || builders.length === 0) return "";
    const prevIdx = this.lastPick.get(poolKey);
    let idx = Math.floor(this.rng() * builders.length);
    if (idx < 0 || idx >= builders.length) idx = 0;

    if (builders.length > 1 && idx === prevIdx) {
      idx = (idx + 1) % builders.length;
    }

    let text = builders[idx](ctx);
    if (builders.length > 1 && text === this.lastText) {
      idx = (idx + 1) % builders.length;
      text = builders[idx](ctx);
    }

    this.lastPick.set(poolKey, idx);
    this.lastText = text;
    return text;
  }

  forQuestionLoad({ index = 0, total = 1, previousCorrect = null, streak = 0 } = {}) {
    const pools = this._pools();
    const n = index + 1;
    const safeTotal = Math.max(1, total);
    const remaining = safeTotal - index;
    const isFirst = index === 0;
    const isLast = safeTotal > 1 && index === safeTotal - 1;
    const isNearFinish = safeTotal >= 4 && !isLast && index > 0 && remaining <= 3;
    const ctx = { n, total: safeTotal, streak };

    if (isFirst) {
      const candidates = [
        ...pools.first.base,
        ...(pools.first[this.subject] || [])
      ];
      return this._pick("first", candidates, ctx);
    }

    if (isLast) {
      if (previousCorrect === false) {
        return this._pick("lastAfterWrong", pools.lastAfterWrong.base, ctx);
      }
      const candidates = [
        ...pools.lastAfterCorrect.base,
        ...(pools.lastAfterCorrect[this.subject] || [])
      ];
      return this._pick("lastAfterCorrect", candidates, ctx);
    }

    if (previousCorrect === false) {
      return this._pick("afterWrong", pools.afterWrong.base, ctx);
    }

    const candidates = [
      ...pools.afterCorrect.base,
      ...(pools.afterCorrect[this.subject] || [])
    ];
    if (streak >= 3 && pools.afterCorrect.streak) {
      candidates.push(...pools.afterCorrect.streak);
    }
    const nearKey = `${this.subject}NearFinish`;
    if (isNearFinish && pools.afterCorrect[nearKey]) {
      candidates.push(...pools.afterCorrect[nearKey]);
    }
    return this._pick("afterCorrect", candidates, ctx);
  }

  forReadyToCheck({ type = "sequence", lang = null } = {}) {
    const pools = this._pools();
    const isEnglishButton =
      typeof lang === "string"
        ? lang.toLowerCase().startsWith("en")
        : this.locale === "en-US";
    const btn = isEnglishButton ? "Check Answer" : "Cek Jawaban";

    if (type === "multi-select") {
      return this._pick("readyMultiSelect", pools.readyMultiSelect, { btn });
    }
    return this._pick("readySequence", pools.readySequence, { btn });
  }

  forAnswerFeedback({
    correct = true,
    retried = false,
    retryable = false,
    surrendered = false,
    outOfHearts = false
  } = {}) {
    const pools = this._pools();
    if (!correct) {
      if (retryable && pools.feedbackRetry) {
        return this._pick("feedbackRetry", pools.feedbackRetry);
      }
      if (surrendered && pools.feedbackGiveUp) {
        return this._pick("feedbackGiveUp", pools.feedbackGiveUp);
      }
      if (outOfHearts && pools.feedbackOutOfHearts) {
        return this._pick("feedbackOutOfHearts", pools.feedbackOutOfHearts);
      }
      return this._pick("feedbackWrong", pools.feedbackWrong);
    }
    if (retried && pools.feedbackCorrectRetry) {
      return this._pick("feedbackCorrectRetry", pools.feedbackCorrectRetry);
    }
    const subjectPool = pools.feedbackCorrect[this.subject];
    const candidates = subjectPool && subjectPool.length
      ? subjectPool
      : pools.feedbackCorrect.base;
    return this._pick("feedbackCorrect", candidates);
  }
}

export function createExplorerSpeech(options = {}) {
  return new ExplorerSpeech(options);
}

