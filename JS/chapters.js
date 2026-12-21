/* Classek student chapters: chapter list, chapter page, exercises, solutions, progress.

   Firestore layout (content is written by the admin only, see firestore.rules):
     chapters/{chapterId}                                   level, subject, topic, title, title_ar, order, published, rappel, exerciseCount
     chapters/{chapterId}/exercises/{exId}                  order, difficulty, lang (algo | python, optional), statement, hints[]  (hint: legacy single string)
     chapters/{chapterId}/exercises/{exId}/private/solution { text }   (fetched only when the student asks for it)
   Student progress:
     users/{uid}/progress/{chapterId}                       { status: { exId: "done" | "mid" | "review" } }  (all three = the exercise is finished)

   The page chrome is in the student's language (EN / AR); the course content is French. */

import { lintWeb } from "./weblint.js?v=2";
import { openAlgoViz, openAlgoLibrary, libraryLabel, algoTitle, hasAlgoViz, kindForCode, registerAnimations } from "./algoviz.js?v=70";
import { assembleWeb, fileExplorer, fsParse, fsToDraft, fsClone, fsApply, langOfName } from "./webfiles.js?v=3";
import { mediaStore, applyMedia, snippetOf } from "./webmedia.js?v=1";
import { loadSql, createEngine } from "./webdb.js?v=3";
import { dbPanel } from "./webdbui.js?v=15";
import { renderResume, parseResume } from "./resume.js?v=6";
import { mountPostits } from "./postits.js?v=5";
import { tableNode, tableScore, tableGood, tableFilled, extractRows } from "./qtable.js?v=2";

var STR = {
  fr: {
    loading: "Chargement…",
    loadFail: "Impossible de charger les chapitres. Vérifie ta connexion.",
    retry: "Réessayer",
    emptyTitle: "Tes premiers chapitres arrivent",
    emptyText: "Reviens bientôt : de nouveaux exercices sont ajoutés.",
    back: "Retour à {name}",
    allSubjects: "Toutes les matières",
    tabChapters: "Chapitres",
    tabChaptersHint: "Le cours, chapitre par chapitre",
    tabSeriesHint: "Les exercices, du facile au niveau Bac",
    tabDevoirsHint: "Les sujets d’examen, avec correction",
    svIntro: "Suis le cours série par série, du plus simple au sujet de Bac.",
    svIntro_sti: "Révise chapitre par chapitre, puis passe aux sujets de Bac.",
    pyRun: "Exécuter",
    pyRunTitle: "Exécuter le fichier ouvert (comme dans Thonny)",
    pySkel: "Squelette Qt",
    pySkelTitle: "Insère le squelette d’un programme PyQt5 (QApplication + loadUi)",
    pySkelClass: "Squelette (classe)",
    pySkelClassTitle: "Insère le squelette PyQt5 avec une classe qui hérite de QMainWindow",
    pyEmpty: "Clique sur « Exécuter » : la fenêtre PyQt5 s’affichera ici.",
    pyLoading: "Chargement de Python (une seule fois, environ 10 Mo)…",
    pyConsole: "Console",
    pyDesigner: "Designek",
    pyDesignerTitle: "Dessiner l’interface Qt (fichier .ui) avec Designek",
    ppSheet: "Sujet",
    ppPage: "Page {n} / {total}",
    ppPageOf: "Page {n} sur {total}",
    openEditor: "Ouvrir Codek",
    tmWarn: "Prêt ? Lance le chronomètre comme à l’examen : la correction s’ouvre à la fin du temps.",
    tmLeft: "Temps restant",
    tmOver: "Temps écoulé : la correction t’attend sur la page.",
    ppDevoir: "Devoir",
    ppEditor: "Codek",
    ppResult: "Résultat",
    ppRunNote: "Ouvre l’éditeur et écris tes fichiers. La correction s’affiche ici à la fin du temps. (PHP : à tester en local.)",
    ppStart: "Lancer le chronomètre · {t}",
    ppRunNoteTrain: "Ouvre l’éditeur et écris tes fichiers. Clique sur « J’ai terminé » pour voir la correction. (PHP : à tester en local.)",
    ppStep: "Étape {n}/2",
    ppWizTitle: "Comment veux-tu faire ce devoir ?",
    ppDur: "Durée de l’épreuve : {t}",
    codeThemeDark: "Passer le code en sombre",
    codeThemeLight: "Passer le code en clair",
    ppModeTrain: "Entraînement",
    ppModeTrainSub: "Sans chrono",
    ppModeBac: "Mode Bac",
    ppModeBacSub: "Chrono comme à l’examen",
    ppDoneBtn: "J’ai terminé · voir la correction",
    ppTrainDone: "Compare avec ton travail, puis recommence si tu veux.",
    tmTrain: "Entraînement : pas de chrono",
    tmToBac: "Mode Bac · {t}",
    tmToTrain: "Entraînement",
    ppStop: "Arrêter",
    ppLeft: "Temps restant",
    ppCorrTitle: "Correction",
    ppTimeUp: "Le temps est écoulé : voici la correction.",
    ppRestart: "Recommencer",
    ppPrint: "Imprimer",
    ppZoomIn: "Agrandir",
    ppZoomOut: "Réduire",
    ppCorr: "Réponses et correction",
    dvAnswers: "Mes réponses",
    dvExOf: "Étape {i} / {n}",
    dvPick: "Choisis une réponse…",
    dvTrue: "Vrai",
    dvFalse: "Faux",
    dvCheck: "Vérifier mes réponses",
    dvCheckShort: "Vérifier",
    dvNextShort: "Suivante",
    dvShowGood: "Voir les bonnes réponses",
    dvScore: "{n} / {m} bonne(s) réponse(s)",
    dvNoAuto: "Pas de correction automatique ici.",
    dvTyChoice: "Liste déroulante",
    dvTyMulti: "Cases à cocher",
    dvTyRadio: "Un seul choix",
    dvTyTf: "Vrai / Faux",
    dvTyText: "Réponse courte",
    dvTyCode: "Éditeur",
    dvTyGrid: "Tableau à cocher",
    dvTyTable: "Tableau",
    dvPrev: "Étape précédente",
    dvNext: "Étape suivante",
    dvTypeHere: "Ta réponse…",
    ppExam: "Épreuve",
    ppHours: "Durée : {h} h",
    ppPoints: "{p} points",
    exPathTitle: "Ton parcours",
    exPathLine: "{done} / {total} terminés · tu en es au n° {n}",
    exPathAll: "{done} / {total} terminés · bravo, tout est fait !",
    exPathOpen: "Exercice {n}",
    exNoteDone: "Réussi",
    exNoteMid: "À revoir",
    exNoteReview: "Faux",
    exNoteHere: "Tu es ici",
    exNoteLocked: "Verrouillé",
    exNoteNext: "À faire",
    tabSeries: "Séries",
    tabDevoirs: "Devoirs",
    pathTitle: "Ton parcours",
    pathHint: "Les séries suivent l’ordre du cours. Dans chaque série, les exercices montent du facile au niveau Bac.",
    lvlStrip: "Tes exercices par niveau :",
    nextKicker: "Ta prochaine étape",
    nextKickerNew: "Ton point de départ",
    nextEx: "Exercice {i} sur {n}",
    nextMin: "environ {m} min",
    nextGo: "Continuer",
    nextGoNew: "Commencer",
    nextBravo: "Bravo",
    nextAllDone: "Toutes les séries sont terminées",
    nextAllHint: "Revois celles que tu veux dans la liste ci-dessous.",
    lvlTitle: "Tes exercices par niveau",
    stripTitle: "Ton avancement dans le cours",
    stripCount: "{d} / {n} terminées",
    mixEasy: "{n} faciles",
    mixMedium: "{n} moyens",
    mixBac: "{n} Bac",
    svFaits: "{d} / {n} faits",
    exPrev: "Exercice précédent",
    exNext: "Exercice suivant",
    ladderTitle: "Ton échelle de difficulté",
    ladderHint: "Finis 70 % d’un niveau pour ouvrir le suivant. Pas de piège : tu montes marche par marche.",
    lvl1: "Facile",
    lvl2: "Moyen",
    lvl3: "Difficile",
    lvl4: "Très difficile",
    lvlSub1: "Les bases, une idée à la fois",
    lvlSub2: "Combiner plusieurs notions",
    lvlSub3: "Raisonner sans guide",
    lvlSub4: "Le niveau des sujets de Bac",
    tagLocked: "Verrouillé",
    tagHere: "Tu es ici",
    tagDone: "Réussi",
    tagOpen: "Ouvert",
    tagSoon: "Bientôt",
    lockNeed: "Termine 70 % de « {level} » pour ouvrir",
    serieN: "Série {n}",
    svPdf: "PDF",
    svPdfTitle: "Ouvrir la série en PDF",
    svDone: "Terminée",
    stProg: "En cours",
    stNew: "À faire",
    stLocked: "Verrouillée",
    btnStart: "Commencer →",
    btnCont: "Continuer →",
    btnReview: "Revoir",
    btnLocked: "Ouvre le niveau précédent",
    serieMeta: "{n} exercices · {m} min",
    serieMetaNoMin: "{n} exercices",
    seriesEmptyTitle: "Les séries arrivent bientôt",
    seriesEmptyText: "Reviens bientôt : des séries par niveau sont ajoutées.",
    devoirsEmptyTitle: "Les devoirs arrivent bientôt",
    devoirsEmptyText: "Reviens bientôt : des sujets de Bac avec correction sont ajoutés.",
    dvResume: "Reprendre où tu t’es arrêté",
    dvResumeLine: "Étape {i} sur {n}",
    dvHowTitle: "Une correction qui se dévoile petit à petit",
    dvHowHint: "Tu cherches d’abord. Chaque étape s’ouvre seulement quand tu es prêt.",
    dvFlow1: "Réponds",
    dvFlow1t: "étape par étape",
    dvFlow2: "Vérifie",
    dvFlow2t: "✓ / ✗ et ton score",
    dvFlow3: "Corrige",
    dvFlow3t: "la solution, à la fin",
    dvStep1: "Ta réponse",
    dvStep1t: "Écris d’abord ce que tu sais, même incomplet.",
    dvStep2: "Indice",
    dvStep2t: "Une piste pour te lancer, sans la solution.",
    dvStep3: "Méthode",
    dvStep3t: "Les grandes étapes, sans les détails.",
    dvStep4: "Correction",
    dvStep4t: "La solution, après ton temps de réflexion.",
    dvAll: "Tous",
    dvYear: "Année",
    dvYearAll: "Toutes les années",
    dvKind: "Épreuve",
    dvKindAll: "Toutes les épreuves",
    dvSearch: "Rechercher un devoir…",
    svSearch: "Rechercher une série…",
    svLevel: "Niveau",
    svLevelAll: "Tous les niveaux",
    svLevelN: "Niveau {n}",
    svState: "Avancement",
    svStateAll: "Toutes",
    svStNew: "À faire",
    svStProg: "En cours",
    svStDone: "Terminées",
    svNone: "Aucune série ne correspond.",
    dvMain: "Principale",
    dvControl: "Contrôle",
    dvPrat: "Pratique",
    shMain: "Session principale",
    shControl: "Devoir de contrôle",
    shPrat: "Épreuve pratique",
    dvNone: "Aucun devoir dans cette catégorie pour le moment.",
    dvSessMain: "Session principale",
    dvSessControl: "Session de contrôle",
    dvMeta: "{h} h",
    dvExCount: "{n} exercices",
    dvStCount: "{n} étapes",
    dvSaved: "Enregistré",
    dvSaving: "Enregistrement…",
    dvSaveErr: "Non enregistré",
    dvPctDone: "{p} % complété",
    dvPoints: "{n} points",
    dvProgress: "Progression",
    dvStDone: "Terminé",
    dvStProg: "En cours",
    dvStNew: "À faire",
    dvBtnStart: "Commencer →",
    dvBtnCont: "Continuer →",
    dvBtnReview: "Revoir mon devoir",
    subjects: "Matières",
    exercises: "Exercices",
    exercisesCount: "{n} exercices",
    thinkWait: "Réfléchis encore {t}",
    thinkStart: "Commencer à réfléchir · {t}",
    thinkStop: "Arrêter et recommencer",
    thinkPause: "Pause",
    thinkPauseTitle: "Mettre le chronomètre en pause",
    thinkResume: "Reprendre",
    thinkResumeTitle: "Relancer le chronomètre",
    thinkStartTitle: "Lancer le chronomètre de cet exercice",
    thinkDone: "Solution débloquée",
    thinkLocked: "Écris un essai, même incomplet, pour ouvrir la solution (ou attends {t}).",
    tmTop: "Lance le chronomètre : la correction s’ouvre à la fin du temps.",
    tmTopPaused: "Chronomètre en pause : reprends-le pour débloquer la correction.",
    tmTopGo: "Lancer",
    fbAsk: "Ton avis sur cet exercice ?",
    fbEasy: "Facile",
    fbOk: "Bien",
    fbHard: "Difficile",
    fbThanks: "Merci !",
    fbComment: "Écrire un commentaire",
    fbFail: "Impossible d’envoyer. Réessaie.",
    navHome: "Accueil",
    hello: "Bonjour",
    meSub: "Voici où tu en es.",
    meNote: "Terminés = tous les exercices évalués (Correct, Moyen ou Faux). À revoir = ceux que tu as marqués Moyen ou Faux.",
    mePct: "de progression totale",
    stDone: "Terminés",
    stReview: "À revoir",
    stLeft: "À faire",
    resumeCap: "Reprendre où tu t’es arrêté",
    resumeStartCap: "Commence ici",
    resumeBtn: "Continuer",
    resumeStartBtn: "Commencer",
    resumeAllDone: "Tout est terminé !",
    resumeAllDoneSub: "Tu as fini tous les exercices disponibles. D’autres arrivent bientôt.",
    resumeNone: "Les premiers exercices arrivent bientôt.",
    partN: "Partie {n}",
    doneOf: "{d} / {n} exercices",
    chSearch: "Chercher un chapitre…",
    chNoMatch: "Aucun chapitre ne correspond.",
    chGroupCount: "{d} / {n} chapitres",
    chExN: "{n} exercices",
    chDoing: "{d} sur {n} exercices faits",
    chPrev: "Précédent",
    chNext: "Suivant",
    exLocked: "Termine l’exercice précédent pour débloquer celui-ci",
    weightCore: "Essentiel",
    weightMajor: "Important",
    weightMinor: "Complémentaire",
    weightTip: "Couleur du dossier = importance du chapitre pour l’examen",
    progress: "{done} / {total} exercices terminés",
    rappel: "Rappel",
    hint: "Je suis bloqué : un indice",
    hideHint: "Masquer l’indice",
    hintNext: "Indice suivant ({n}/{total})",
    hintLabel: "Indice {n}/{total}",
    hintLabelOne: "Indice",
    lesson: "Cours",
    tabCourse: "Cours",
    tabNotes: "Notes",
    pdfBtn: "PDF",
    pdfNotes: "Mes post-its",
    pdfDetails: "Avec tous les détails (plus de pages)",
    pdfGo: "Télécharger",
    pdfAsk: "Télécharger le résumé (A4)",
    lessonOpen: "Ouvrir le cours",
    lessonClose: "Masquer le cours",
    lessonSections: "{n} sections",
    answerLabel: "Ta réponse",
    liveTitle: "Résultat en direct",
    liveEmpty: "Le résultat apparaît ici dès que tu écris du code.",
    tryIt: "Exécuter",
    animBtn: "Animation",
    toPython: "Écrire en Python",
    toAlgo: "Écrire en algorithme",
    expandCode: "Plein écran",
    copyCode: "Copier le code",
    copied: "Copié",
    tryBack: "Revenir à l’exemple",
    pgClose: "Fermer",
    liveReload: "Recharger",
    liveExpected: "Résultat attendu",
    liveMine: "Mon résultat",
    pgTask: "Exercice",
    answerPlaceholder: "Essaie d’abord : écris ta réponse ici pour débloquer la solution.",
    qPlaceholder: "Ta réponse à la question {n}…",
    saving: "Enregistrement…",
    savedAns: "Enregistré",
    saveAnsFail: "Impossible d’enregistrer ta réponse. Nouvel essai en cours.",
    hintsUsed: "Indices {n}/{total}",
    symArrow: "Affectation (←)",
    symNe: "Différent de (≠)",
    symLe: "Inférieur ou égal (≤)",
    symGe: "Supérieur ou égal (≥)",
    indent: "Indenter",
    reindent: "Tout indenter",
    skeleton: "Squelette HTML",
    skeletonTitle: "Insérer la structure de base d’une page HTML",
    linkFiles: "Relier CSS/JS",
    linkFilesTitle: "Ajouter les liens vers tes fichiers CSS et JavaScript",
    outdent: "Désindenter",
    showSolution: "Afficher la solution",
    solution: "Solution",
    gotIt: "J’ai compris",
    reviewLater: "À revoir",
    evalAsk: "Comment s’est passé ton exercice ? (choix définitif)",
    evalOk: "Correct à 100 %",
    evalMid: "Moyen",
    evalBad: "Faux",
    evalAuto: "Tu n’as presque rien répondu : l’exercice est compté « Faux » automatiquement.",
    evalMine: "Ton évaluation",
    loadSol: "Chargement de la solution…",
    done: "Réussi",
    mid: "Moyen",
    review: "Faux",
    d_easy: "Facile",
    d_medium: "Moyen",
    d_bac: "Niveau Bac",
    s_prog: "Programmation",
    s_sti: "STI (Web)",
    s_info: "Informatique",
    chaptersCount: "{n} chapitres",
    chaptersOne: "1 chapitre",
    lcIdea: "Idée",
    lcMethod: "Méthode",
    lcAlgo: "Algo",
    lcCode: "Code",
    lcWarn: "Piège",
    lcNote: "Notion",
    lcMin: "{n} min",
    soon: "Bientôt disponible",
    notes: "Mes notes",
    notesHint: "Écris ce qui compte pour toi dans ce cours.",
    newNote: "Nouvelle note",
    noteEdit: "Modifier la note",
    noteColor: "Couleur",
    nc_lime: "Vert",
    nc_blue: "Bleu",
    nc_pink: "Rose",
    nc_azure: "Marine",
    noteTitle: "Titre",
    noteBody: "Écris ta note ici…",
    save: "Enregistrer",
    cancel: "Annuler",
    del: "Supprimer",
    confirmDelete: "Supprimer cette note ?",
    untitled: "Sans titre",
    notesCount: "{n} notes",
    noteOne: "1 note",
    notesFail: "Les notes sont indisponibles pour le moment.",
    desc_prog: "Algorithmique, Python et exercices type Bac",
    desc_sti: "Web, HTML, CSS et plus encore",
    desc_info: "Cours et exercices, pas à pas",
    saveFail: "Impossible d’enregistrer ta progression. Réessaie.",
    solFail: "Impossible de charger la solution. Réessaie.",
  },
  ar: {
    loading: "لحظة…",
    loadFail: "ما نجمناش نحمّلو الفصول. تثبّت من الإنترنت.",
    retry: "عاود جرّب",
    emptyTitle: "أول الفصول جايين في الطريق",
    emptyText: "ارجع قريب: تمارين جديدة تتزاد.",
    back: "رجوع إلى {name}",
    allSubjects: "كل المواد",
    tabChapters: "الدروس",
    tabChaptersHint: "الدرس، فصل بفصل",
    tabSeriesHint: "التمارين، من السهل لمستوى الباك",
    tabDevoirsHint: "مواضيع الامتحان مع التصحيح",
    svIntro: "تبع الدرس سيري بسيري، من الأسهل لموضوع الباك.",
    svIntro_sti: "راجع درس بدرس، وبعدها اعمل مواضيع الباك.",
    pyRun: "تشغيل",
    pyRunTitle: "شغّل الملف المفتوح (كيما في Thonny)",
    pySkel: "هيكل Qt",
    pySkelTitle: "يدخل هيكل برنامج PyQt5 (QApplication + loadUi)",
    pySkelClass: "هيكل (class)",
    pySkelClassTitle: "يدخل هيكل PyQt5 بـ class ترث من QMainWindow",
    pyEmpty: "كليكي على « تشغيل » وتظهر نافذة PyQt5 هنا.",
    pyLoading: "تحميل Python (مرة وحدة، تقريبا 10 Mo)…",
    pyConsole: "الكونسول",
    pyDesigner: "Designek",
    pyDesignerTitle: "ارسم واجهة Qt (ملف .ui) بـ Designek",
    ppSheet: "الموضوع",
    ppPage: "صفحة {n} / {total}",
    ppPageOf: "صفحة {n} من {total}",
    openEditor: "فتح Codek",
    tmWarn: "حاضر؟ شغّل المؤقّت كيما في الامتحان، والتصحيح يتفتح كي يخلص الوقت.",
    tmLeft: "الوقت المتبقّي",
    tmOver: "خلص الوقت: التصحيح ينتظرك في الصفحة.",
    ppDevoir: "الفرض",
    ppEditor: "Codek",
    ppResult: "النتيجة",
    ppRunNote: "افتح المحرّر واكتب ملفاتك. التصحيح يظهر هنا كي يخلص الوقت. (PHP جرّبو في السيرفر المحلّي.)",
    ppStart: "شغّل المؤقّت · {t}",
    ppRunNoteTrain: "افتح المحرّر واكتب ملفاتك. كي تكمّل اضغط « كمّلت » باش تشوف التصحيح. (PHP جرّبو في السيرفر المحلّي.)",
    ppStep: "المرحلة {n}/2",
    ppWizTitle: "كيفاش تحب تعمل الفرض هذا؟",
    ppDur: "مدّة الاختبار: {t}",
    codeThemeDark: "الكود بالوضع الداكن",
    codeThemeLight: "الكود بالوضع الفاتح",
    ppModeTrain: "تدريب",
    ppModeTrainSub: "بلا مؤقّت",
    ppModeBac: "وضع الباك",
    ppModeBacSub: "مؤقّت كيما في الامتحان",
    ppDoneBtn: "كمّلت · شوف التصحيح",
    ppTrainDone: "قارن بخدمتك، وعاود كان تحب.",
    tmTrain: "تدريب: بلا مؤقّت",
    tmToBac: "وضع الباك · {t}",
    tmToTrain: "تدريب",
    ppStop: "إيقاف",
    ppLeft: "الوقت المتبقّي",
    ppCorrTitle: "التصحيح",
    ppTimeUp: "خلص الوقت: هذا التصحيح.",
    ppRestart: "عاود من الأول",
    ppPrint: "طباعة",
    ppZoomIn: "تكبير",
    ppZoomOut: "تصغير",
    ppCorr: "الإجابات والتصحيح",
    dvAnswers: "إجاباتي",
    dvExOf: "المرحلة {i} / {n}",
    dvPick: "اختر إجابة…",
    dvTrue: "صحيح",
    dvFalse: "خطأ",
    dvCheck: "تحقّق من إجاباتي",
    dvCheckShort: "تحقّق",
    dvNextShort: "التالية",
    dvShowGood: "أظهر الإجابات الصحيحة",
    dvScore: "{n} / {m} إجابة صحيحة",
    dvNoAuto: "لا يوجد تصحيح آلي هنا.",
    dvTyChoice: "قائمة منسدلة",
    dvTyMulti: "خانات اختيار",
    dvTyRadio: "اختيار واحد",
    dvTyTf: "صحيح / خطأ",
    dvTyText: "إجابة قصيرة",
    dvTyCode: "كود",
    dvTyGrid: "جدول اختيار",
    dvTyTable: "جدول",
    dvPrev: "المرحلة السابقة",
    dvNext: "المرحلة التالية",
    dvTypeHere: "إجابتك…",
    ppExam: "اختبار",
    ppHours: "المدة : {h} س",
    ppPoints: "{p} نقطة",
    exPathTitle: "مسارك",
    exPathLine: "{done} / {total} منتهية · وصلت للتمرين {n}",
    exPathAll: "{done} / {total} منتهية · برافو، كمّلت كل شي !",
    exPathOpen: "التمرين {n}",
    exNoteDone: "صحيح",
    exNoteMid: "للمراجعة",
    exNoteReview: "غلط",
    exNoteHere: "أنت هنا",
    exNoteLocked: "مقفل",
    exNoteNext: "للإنجاز",
    tabSeries: "السلاسل",
    tabDevoirs: "الفروض",
    pathTitle: "طريقك",
    pathHint: "السيريات تتبع ترتيب الدرس. في كل سيري، التمارين تطلع من السهل لمستوى الباك.",
    lvlStrip: "تمارينك حسب المستوى :",
    nextKicker: "خطوتك الجاية",
    nextKickerNew: "نقطة البداية متاعك",
    nextEx: "التمرين {i} من {n}",
    nextMin: "حوالي {m} دقيقة",
    nextGo: "كمّل",
    nextGoNew: "ابدا",
    nextBravo: "برافو",
    nextAllDone: "كمّلت كل السيريات",
    nextAllHint: "ارجع للّي تحب في القائمة اللي تحت.",
    lvlTitle: "تمارينك حسب المستوى",
    stripTitle: "تقدّمك في الدرس",
    stripCount: "{d} / {n} مكمّلين",
    mixEasy: "{n} سهل",
    mixMedium: "{n} متوسط",
    mixBac: "{n} باك",
    svFaits: "{d} / {n} مكمّلين",
    exPrev: "التمرين اللي قبل",
    exNext: "التمرين اللي بعد",
    ladderTitle: "سلّم الصعوبة متاعك",
    ladderHint: "كمّل 70 % من مستوى باش يتفتح اللي بعدو. ما فما حتى فخ: تطلع درجة درجة.",
    lvl1: "سهل",
    lvl2: "متوسط",
    lvl3: "صعب",
    lvl4: "صعب برشا",
    lvlSub1: "الأساسيات، فكرة في كل مرة",
    lvlSub2: "نجمّع أكثر من مفهوم",
    lvlSub3: "نفكّر بلا مساعدة",
    lvlSub4: "مستوى مواضيع الباك",
    tagLocked: "مقفول",
    tagHere: "إنت هنا",
    tagDone: "نجحت",
    tagOpen: "مفتوح",
    tagSoon: "قريب",
    lockNeed: "كمّل 70 % من « {level} » باش يتفتح",
    serieN: "سلسلة {n}",
    svPdf: "PDF",
    svPdfTitle: "افتح السلسلة PDF",
    svDone: "كملت",
    stProg: "جارية",
    stNew: "باش تعملها",
    stLocked: "مقفولة",
    btnStart: "ابدا ←",
    btnCont: "كمّل ←",
    btnReview: "راجع",
    btnLocked: "حلّ المستوى اللي قبل",
    serieMeta: "{n} تمارين · {m} د",
    serieMetaNoMin: "{n} تمارين",
    seriesEmptyTitle: "السلاسل جاية قريب",
    seriesEmptyText: "ارجع قريب: تتزاد سلاسل حسب المستوى.",
    devoirsEmptyTitle: "الفروض جاية قريب",
    devoirsEmptyText: "ارجع قريب: تتزاد مواضيع باك مع التصحيح.",
    dvResume: "كمّل وين وقفت",
    dvResumeLine: "المرحلة {i} من {n}",
    dvHowTitle: "تصحيح يتكشّف شوية شوية",
    dvHowHint: "تقلّب بروحك لول. كل مرحلة تتفتح كي تكون حاضر.",
    dvFlow1: "جاوب",
    dvFlow1t: "مرحلة بمرحلة",
    dvFlow2: "تثبّت",
    dvFlow2t: "✓ / ✗ والنتيجة",
    dvFlow3: "صحّح",
    dvFlow3t: "الحل في الآخر",
    dvStep1: "جوابك",
    dvStep1t: "اكتب لول اللي تعرفو، ولو ناقص.",
    dvStep2: "تلميح",
    dvStep2t: "فكرة باش تبدا، من غير الحل.",
    dvStep3: "الطريقة",
    dvStep3t: "الخطوات الكبيرة، من غير التفاصيل.",
    dvStep4: "التصحيح",
    dvStep4t: "الحل، بعد وقت التفكير.",
    dvAll: "الكل",
    dvYear: "السنة",
    dvYearAll: "كل السنوات",
    dvKind: "الاختبار",
    dvKindAll: "كل الاختبارات",
    dvSearch: "ابحث عن فرض…",
    svSearch: "ابحث عن سلسلة…",
    svLevel: "المستوى",
    svLevelAll: "كل المستويات",
    svLevelN: "المستوى {n}",
    svState: "التقدّم",
    svStateAll: "الكل",
    svStNew: "للإنجاز",
    svStProg: "جارية",
    svStDone: "منتهية",
    svNone: "لا توجد سلسلة مطابقة.",
    dvMain: "رئيسية",
    dvControl: "مراقبة",
    dvPrat: "تطبيقي",
    shMain: "الدورة الرئيسية",
    shControl: "فرض مراقبة",
    shPrat: "اختبار تطبيقي",
    dvNone: "لا توجد فروض في هذا الصنف حاليا.",
    dvSessMain: "الدورة الرئيسية",
    dvSessControl: "دورة المراقبة",
    dvMeta: "{h} س",
    dvExCount: "{n} تمارين",
    dvStCount: "{n} مراحل",
    dvSaved: "تم الحفظ",
    dvSaving: "جارٍ الحفظ…",
    dvSaveErr: "لم يتم الحفظ",
    dvPctDone: "{p}٪ منجز",
    dvPoints: "{n} نقطة",
    dvProgress: "التقدّم",
    dvStDone: "كمل",
    dvStProg: "جاري",
    dvStNew: "باش تعملو",
    dvBtnStart: "ابدا ←",
    dvBtnCont: "كمّل ←",
    dvBtnReview: "راجع فرضي",
    subjects: "المواد",
    exercises: "التمارين",
    exercisesCount: "{n} تمارين",
    thinkWait: "فكّر زادة {t}",
    thinkStart: "ابدأ التفكير · {t}",
    thinkStop: "أوقف وابدأ من جديد",
    thinkPause: "إيقاف مؤقت",
    thinkPauseTitle: "أوقف العدّاد مؤقتا",
    thinkResume: "استئناف",
    thinkResumeTitle: "شغّل العدّاد من جديد",
    thinkStartTitle: "شغّل عدّاد هذا التمرين",
    thinkDone: "الحلّ مفتوح",
    thinkLocked: "اكتب محاولة، حتى ناقصة، باش يتفتح الحلّ (ولا استنّى {t}).",
    tmTop: "شغّل العدّاد: التصحيح يتفتح كي يخلص الوقت.",
    tmTopPaused: "العدّاد موقّف: رجّعو باش يتفتح التصحيح.",
    tmTopGo: "شغّل",
    fbAsk: "رأيك في التمرين؟",
    fbEasy: "سهل",
    fbOk: "مناسب",
    fbHard: "صعب",
    fbThanks: "يعطيك الصحة!",
    fbComment: "اكتب تعليق",
    fbFail: "ما نجّمناش نبعثوه. عاود.",
    navHome: "الرئيسية",
    hello: "مرحبا",
    meSub: "هذا وين وصلت.",
    meNote: "منجزة = كل التمارين اللي قيّمتها (صحيح، متوسط أو غلط). للمراجعة = اللي حطّيتها متوسط أو غلط.",
    mePct: "من التقدّم الكلي",
    stDone: "منجزة",
    stReview: "للمراجعة",
    stLeft: "المتبقية",
    resumeCap: "كمّل من وين وقفت",
    resumeStartCap: "ابدأ من هنا",
    resumeBtn: "كمّل",
    resumeStartBtn: "ابدأ",
    resumeAllDone: "كلشي مكتمل!",
    resumeAllDoneSub: "كمّلت كل التمارين المتوفرة. جاية أخرى قريب.",
    resumeNone: "أول التمارين جاية قريب.",
    partN: "الجزء {n}",
    doneOf: "{d} / {n} تمارين",
    chSearch: "ابحث عن درس…",
    chNoMatch: "ما فما حتى درس يطابق بحثك.",
    chGroupCount: "{d} / {n} دروس",
    chExN: "{n} تمارين",
    chDoing: "{d} من {n} تمارين مكمّلة",
    chPrev: "السابق",
    chNext: "التالي",
    exLocked: "كمّل التمرين اللي قبل باش يتفتح هذا",
    weightCore: "أساسي",
    weightMajor: "مهم",
    weightMinor: "تكميلي",
    weightTip: "لون الملف = أهمية الدرس في الامتحان",
    progress: "{done} / {total} تمارين مكتملة",
    rappel: "تذكير",
    hint: "تعطّلت: شوف تلميح",
    hideHint: "خبّي التلميح",
    hintNext: "التلميح الموالي ({n}/{total})",
    hintLabel: "تلميح {n}/{total}",
    hintLabelOne: "تلميح",
    lesson: "الدرس",
    tabCourse: "الدرس",
    tabNotes: "ملاحظات",
    pdfBtn: "PDF",
    pdfNotes: "ملاحظاتي",
    pdfDetails: "مع كل التفاصيل (صفحات أكثر)",
    pdfGo: "نزّل",
    pdfAsk: "نزّل الملخص (A4)",
    lessonOpen: "شوف الدرس",
    lessonClose: "خبّي الدرس",
    lessonSections: "{n} أقسام",
    answerLabel: "جوابك",
    liveTitle: "النتيجة مباشرة",
    liveEmpty: "النتيجة تظهر هنا كي تبدا تكتب الكود.",
    tryIt: "شغّل",
    animBtn: "رسم متحرك",
    toPython: "الكتابة بلغة Python",
    toAlgo: "الكتابة بالخوارزمية",
    expandCode: "ملء الشاشة",
    copyCode: "نسخ الكود",
    copied: "تم النسخ",
    tryBack: "ارجع للمثال",
    pgClose: "سكّر",
    liveReload: "أعد التحميل",
    liveExpected: "النتيجة المطلوبة",
    liveMine: "نتيجتي",
    pgTask: "التمرين",
    answerPlaceholder: "جرّب الأول: اكتب جوابك هنا باش يتفتح الحل.",
    qPlaceholder: "جوابك على السؤال {n}…",
    saving: "نحفظو…",
    savedAns: "تمّ الحفظ",
    saveAnsFail: "ما نجمناش نحفظو جوابك. باش نعاودو المحاولة.",
    hintsUsed: "تلميحات {n}/{total}",
    symArrow: "إسناد (←)",
    symNe: "مختلف عن (≠)",
    symLe: "أصغر أو يساوي (≤)",
    symGe: "أكبر أو يساوي (≥)",
    indent: "إزاحة",
    reindent: "ترتيب الكود",
    skeleton: "هيكل HTML",
    skeletonTitle: "إدراج هيكل صفحة HTML الأساسي",
    linkFiles: "ربط CSS/JS",
    linkFilesTitle: "زيد روابط ملفات CSS وJavaScript متاعك",
    outdent: "تراجع",
    showSolution: "شوف الحل",
    solution: "الحل",
    gotIt: "نجحت",
    reviewLater: "نراجعو بعد",
    evalAsk: "كيفاش مشى التمرين ؟ (اختيار نهائي)",
    evalOk: "صحيح 100%",
    evalMid: "متوسط",
    evalBad: "غلط",
    evalAuto: "ما جاوبتش على أغلب الأسئلة: التمرين يتحسب « غلط » أوتوماتيكيا.",
    evalMine: "تقييمك",
    loadSol: "نحمّلو في الحل…",
    done: "صحيح",
    mid: "متوسط",
    review: "غلط",
    d_easy: "سهل",
    d_medium: "متوسط",
    d_bac: "مستوى الباك",
    s_prog: "البرمجة",
    s_sti: "STI (الويب)",
    s_info: "الإعلامية",
    chaptersCount: "{n} فصول",
    chaptersOne: "فصل واحد",
    lcIdea: "فكرة",
    lcMethod: "طريقة",
    lcAlgo: "خوارزمية",
    lcCode: "كود",
    lcWarn: "انتبه",
    lcNote: "مفهوم",
    lcMin: "{n} د",
    soon: "قريبا",
    notes: "ملاحظاتي",
    notesHint: "اكتب اللي يهمك من الدرس.",
    newNote: "ملاحظة جديدة",
    noteEdit: "تعديل الملاحظة",
    noteColor: "اللون",
    nc_lime: "أخضر",
    nc_blue: "أزرق",
    nc_pink: "وردي",
    nc_azure: "كحلي",
    noteTitle: "العنوان",
    noteBody: "اكتب ملاحظتك هنا…",
    save: "حفظ",
    cancel: "إلغاء",
    del: "حذف",
    confirmDelete: "تحب تحذف الملاحظة هذي؟",
    untitled: "بلا عنوان",
    notesCount: "{n} ملاحظات",
    noteOne: "ملاحظة وحدة",
    notesFail: "الملاحظات موش متوفرة توّا.",
    desc_prog: "خوارزميات وPython وتمارين على نمط الباك",
    desc_sti: "الويب وHTML وCSS وأكثر",
    desc_info: "دروس وتمارين خطوة بخطوة",
    saveFail: "ما نجمناش نحفظو تقدمك. عاود جرّب.",
    solFail: "ما نجمناش نحمّلو الحل. عاود جرّب.",
  },
};

var LEVEL_ID = { "2": "2eme", "3": "3eme", "4": "bac" }; // from levelCodeOf() in student.js
var SUBJECTS = ["prog", "sti", "info"];
var SUBJECTS_BY_LEVEL = { "2eme": ["info"], "3eme": ["prog", "sti"], bac: ["prog", "sti"] };
var SUBJECT_COLOR = { prog: "#0464de", sti: "#aee37b", info: "#0464de" };
var MIN_ANSWER = 10; // characters typed before the solution unlocks
/* Thinking time before the solution button unlocks (seconds), by difficulty. An exercise can set its own with "think" (0 = no wait). */
var THINK_DEFAULT = { easy: 60, medium: 180, bac: 360 };
var THINK_KEY = "classledger:think:";
var thinkSpent = {}; // "chapterId/exId" -> seconds the exercise has been open and on screen
var thinkTimers = {}; // "chapterId/exId" -> { card, update }
var thinkTick = 0;
var THINK_PAUSE_KEY = "classledger:thinkp:";
var thinkPaused = {}; // "chapterId/exId" -> true while the student has paused the countdown
var thinkHero = null; // the start/timer button of the série banner: { el, update }
function thinkNeed(ex, diff) {
  if (ex.think != null && ex.think !== "" && isFinite(Number(ex.think)) && Number(ex.think) >= 0) {
    return Math.min(3600, Math.round(Number(ex.think)));
  }
  return THINK_DEFAULT[diff] || 0;
}
/* "J'ai essayé": the student wrote something (even incomplete) for this exercise. That opens the solution without waiting for the timer. */
function hasAttempt(key) {
  var p = key + "#";
  return Object.keys(drafts).some(function (k) {
    return k.indexOf(p) === 0 && String(drafts[k] || "").trim().length >= 3;
  });
}
function mmss(sec) {
  sec = Math.max(0, Math.ceil(sec));
  var m = Math.floor(sec / 60);
  var r = sec % 60;
  return m + ":" + (r < 10 ? "0" : "") + r;
}
function loadThink() {
  try {
    thinkSpent = JSON.parse(localStorage.getItem(THINK_KEY + ctx.uid) || "{}") || {};
  } catch (e) {
    thinkSpent = {};
  }
  try {
    thinkPaused = JSON.parse(localStorage.getItem(THINK_PAUSE_KEY + ctx.uid) || "{}") || {};
  } catch (e) {
    thinkPaused = {};
  }
}
function saveThink() {
  try {
    localStorage.setItem(THINK_KEY + ctx.uid, JSON.stringify(thinkSpent));
    localStorage.setItem(THINK_PAUSE_KEY + ctx.uid, JSON.stringify(thinkPaused));
  } catch (e) {}
}
function startThinkTicker() {
  setInterval(function () {
    if (document.hidden) return; // time only counts while the page is on screen
    thinkTick++;
    Object.keys(thinkTimers).forEach(function (k) {
      var tm = thinkTimers[k];
      if (!tm.card.isConnected) {
        delete thinkTimers[k];
        return;
      }
      if (thinkSpent[k] === undefined) return; // the student has not pressed "start" yet
      if (thinkPaused[k]) return; // paused
      if (tm.card.classList.contains("is-collapsed")) return; // a closed exercise does not count
      thinkSpent[k] = (thinkSpent[k] || 0) + 1;
      tm.update();
    });
    if (thinkHero) {
      if (thinkHero.el.isConnected) thinkHero.update();
      else thinkHero = null;
    }
    if (topAlert && thinkInfoByKey(topAlert.key).running) hideTopAlert(); // the timer is running: the alert has done its job
    if (thinkTick % 5 === 0) saveThink();
  }, 1000);
}
/* The thinking timer of an exercise, as the série page needs it (the banner button, the alert, the solution button). */
function thinkInfoByKey(key) {
  var cur = S.cur && S.cur.exercises ? S.cur.exercises : [];
  var id = key.slice(key.indexOf("/") + 1);
  var ex = cur.filter(function (e) {
    return e.id === id;
  })[0];
  var ch = S.cur ? { id: S.cur.id, kind: "serie" } : null;
  return ex && ch ? thinkInfo(ch, ex) : { key: key, running: false, timed: false };
}
function thinkInfo(ch, ex) {
  var key = ch.id + "/" + ex.id;
  var st = statusOf(ch.id)[ex.id];
  var diff = ex.difficulty === "bac" || ex.difficulty === "medium" ? ex.difficulty : "easy";
  var need = st || ch.kind === "devoir" ? 0 : thinkNeed(ex, diff);
  var started = thinkSpent[key] !== undefined;
  var left = Math.max(0, need - (thinkSpent[key] || 0));
  var paused = started && !!thinkPaused[key];
  var finished = need > 0 && started && left <= 0;
  return { key: key, diff: diff, need: need, timed: need > 0, started: started, left: left, paused: paused, finished: finished, running: started && !paused && !finished };
}
function thinkRepaint(key) {
  if (thinkTimers[key]) thinkTimers[key].update();
  if (thinkHero && thinkHero.el.isConnected) thinkHero.update();
  if (topAlert && topAlert.key === key && thinkInfoByKey(key).running) hideTopAlert();
}
function thinkStart(key) {
  if (thinkSpent[key] === undefined) thinkSpent[key] = 0; // "start": the countdown begins now
  delete thinkPaused[key]; // ... or goes on after a pause
  saveThink();
  thinkRepaint(key);
}
function thinkPause(key) {
  thinkPaused[key] = true;
  saveThink();
  thinkRepaint(key);
}
/* The alert that drops from the top of the page when the student starts to write while the timer is not running. */
var topAlert = null; // { el, key }
var topAlertTimer = 0;
var nudgedAt = {}; // "chapterId/exId" -> when the alert was last shown
function hideTopAlert() {
  clearTimeout(topAlertTimer);
  if (topAlert) topAlert.el.remove();
  topAlert = null;
}
function typingNudge(ch, ex) {
  var i = thinkInfo(ch, ex);
  if (!i.timed || i.running || i.finished) return;
  var now = Date.now();
  if (nudgedAt[i.key] && now - nudgedAt[i.key] < 45000) return; // once in a while, not at every key
  nudgedAt[i.key] = now;
  hideTopAlert();
  var d = el("div", "tm-alert tm-top");
  d.setAttribute("role", "alert");
  var ico = el("span", "tm-alert-ico");
  ico.innerHTML = SW_ICON.clock; // static, trusted SVG
  var go = el("button", "tm-alert-go");
  go.type = "button";
  go.innerHTML = SW_ICON.play; // static, trusted SVG
  go.append(el("span", "", t(i.paused ? "thinkResume" : "tmTopGo")));
  go.addEventListener("click", function () {
    thinkStart(i.key);
    hideTopAlert();
  });
  var x = el("button", "tm-top-x", "×");
  x.type = "button";
  x.setAttribute("aria-label", t("pgClose"));
  x.addEventListener("click", hideTopAlert);
  d.append(ico, el("span", "tm-alert-t", t(i.paused ? "tmTopPaused" : "tmTop")), go, x);
  document.body.append(d);
  topAlert = { el: d, key: i.key };
  topAlertTimer = setTimeout(hideTopAlert, 9000);
}
var ratings = {}; // "chapterId/exId" -> "easy" | "ok" | "hard" (the student's own opinion)

var ICON_RESET =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4.5v4.8h4.8"/></svg>';
var ICON_LOCK =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
var ICON_BACK =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg>';

var ctx = null;
var S = {
  loadedKey: null, // level code the list was loaded for
  loading: false,
  failed: false,
  chapters: [],
  dvCloud: {}, // chapters whose dvMeta came from Firestore
  dvMeta: {}, // chapterId -> { pct, cur, frac } of a theory devoir (saved with the answers)
  status: {}, // chapterId -> { exId: "done" | "mid" | "review" }: any of the three means finished
  notes: [], // all of the student's notes, newest first
  notesOk: true,
  subject: null,
  extra: [], // series and devoirs (they live in the chapters collection with kind: "serie" | "devoir"; kept out of the chapter totals)
  cur: null, // { id, exercises, loading, failed } for the open chapter
};
var drafts = {}; // "chapterId/exId#box" -> typed answer (survives re-renders; box "0" = the only box, "1".."n" = one per question)
var answersLoaded = {}; // chapterId -> the saved answers were read from Firestore
var saveTimers = {}; // "chapterId/exId" -> pending save (debounce)
var saveState = {}; // "chapterId/exId" -> "saving" | "saved" | "error"
var saveVer = {}; // "chapterId/exId" -> counter, to know if more was typed while a save was running
var hintShown = {}; // "chapterId/exId" -> how many hints the student has revealed (one per click)
var deskOpen = {}; // "chapterId/exId" -> true/false once the student opened/closed an exercise on a wide screen (until then: only finished exercises are closed)
var autoSol = {}; // "chapterId/exId" -> the solution of an evaluated exercise is being loaded
var autoScrolled = {}; // chapterId -> true once the page has scrolled to the exercise the student reached (reset when entering the exercises again)
var openEx = {}; // chapterId -> id of the exercise that is open on phones (the others are one row each)
var tabs = {}; // chapterId -> "course" | "ex" | "notes": what the middle of the chapter page shows
var notesWide = window.matchMedia("(min-width: 1101px)"); // wide: notes sit in a column on the right; narrower: they are a third tab
var lessonOpen = {}; // chapterId -> the lesson is open (it is closed until the student asks)
var sectionOpen = {}; // "chapterId#index" -> that lesson section is open
var courseMode = {}; // chapterId -> "resume" | "full": what the Course tab shows when the chapter has a résumé
var NOTES_OPEN_KEY = "cl.notesOpen";
function notesOpenGet() {
  try {
    return window.localStorage.getItem(NOTES_OPEN_KEY) === "1";
  } catch (e) {
    return false;
  }
}
function notesOpenSet(on) {
  try {
    window.localStorage.setItem(NOTES_OPEN_KEY, on ? "1" : "0");
  } catch (e) {}
}
var revealed = {};
var solutions = {}; // "chapterId/exId" -> text
var rowError = {};
var editing = null; // note id, "new", or null
var noteDraft = { title: "", body: "" };
var noteError = "";
var NOTE_COLORS = { lime: "#aee37b", blue: "#0464de", pink: "#e64d6b", azure: "#032c7b" }; // the site palette
var NOTE_ORDER = ["lime", "blue", "pink", "azure"];
var NOTE_INK = { lime: "#1f4a0c", blue: "#ffffff", pink: "#ffffff", azure: "#ffffff" }; // text on top of each colour
var NOTE_COLOR_KEY = "classledger:noteColors";
var NOTE_TITLE_MAX = 100;
var NOTE_BODY_MAX = 4000;
var ANSWER_MAX = 4000; // characters per answer box
var MIN_Q = 5; // characters typed in each question box before the solution unlocks

function t(key) {
  return STR[ctx && ctx.getLang() === "ar" ? "ar" : "fr"][key];
}
function tf(key, vars) {
  var out = t(key);
  Object.keys(vars || {}).forEach(function (k) {
    out = out.replace("{" + k + "}", vars[k]);
  });
  return out;
}
function $(id) {
  return document.getElementById(id);
}
function el(tag, cls, text) {
  var node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

/* ---------------- tiny safe markdown: ## title, **bold**, `code`, ``` fences ``` ---------------- */
var inlineRich = false; // the printed subject of a devoir also understands __underlined__ and *italic*
function inline(parent, text) {
  String(text)
    .split(inlineRich ? /(\*\*__[^_*]+__\*\*|\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|`[^`]+`)/ : /(\*\*__[^_*]+__\*\*|\*\*[^*]+\*\*|`[^`]+`)/)
    .forEach(function (part) {
      if (!part) return;
      if (part.slice(0, 4) === "**__" && part.slice(-4) === "__**" && part.length > 8) {
        // **__Exemple__** : bold and underlined
        var su = el("strong", "");
        su.append(el("u", "pp-u", part.slice(4, -4)));
        parent.append(su);
      } else if (part.slice(0, 2) === "**" && part.slice(-2) === "**" && part.length > 4) {
        parent.append(el("strong", "", part.slice(2, -2)));
      } else if (inlineRich && part.slice(0, 2) === "__" && part.slice(-2) === "__" && part.length > 4) {
        parent.append(el("u", "pp-u", part.slice(2, -2)));
      } else if (inlineRich && part.charAt(0) === "*" && part.slice(-1) === "*" && part.length > 2 && part.charAt(1) !== "*") {
        parent.append(el("em", "", part.slice(1, -1)));
      } else if (part.charAt(0) === "`" && part.slice(-1) === "`" && part.length > 2) {
        parent.append(el("code", "ch-inline-code", part.slice(1, -1)));
      } else {
        parent.append(document.createTextNode(part));
      }
    });
}
// code blocks: ```algo and ```python written one after the other become one block with two tabs
// (Algorithme is the default, the choice is remembered); a block with no language stays as it is (traces, outputs)
var CODE_LABEL = { algo: "Algorithme", python: "Python", html: "HTML", htmlsrc: "HTML", css: "CSS", js: "JavaScript", php: "PHP", sql: "SQL" };
var codeLang = "algo";
try {
  var savedLang = window.localStorage.getItem("cl.codeLang");
  if (savedLang === "python" || savedLang === "algo") codeLang = savedLang;
} catch (e) {}

function setCodeLang(l) {
  codeLang = l;
  try {
    window.localStorage.setItem("cl.codeLang", l);
  } catch (e) {}
  Array.prototype.forEach.call(document.querySelectorAll(".code-pair"), function (p) {
    p.setAttribute("data-lang", l);
    Array.prototype.forEach.call(p.querySelectorAll(".code-tab"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-l") === l ? "true" : "false");
    });
  });
}

function wordSet(list) {
  var o = Object.create(null);
  list.split(" ").forEach(function (w) {
    o[w] = true;
  });
  return o;
}
var KEYWORDS = {
  algo: wordSet("Fonction Procédure DEBUT FIN Si Alors Sinon FinSi Pour de à Faire FinPour Tant que FinTantQue Répéter Jusqu'à Vrai Faux div mod ET OU NON Retourner Lire Écrire"),
  python: wordSet("def if elif else return for while in range and or not True False None break continue pass import from as print len input int float str abs max min is class"),
};
// algorithm keywords are recognised whatever the case or accents the student types (fonction, FONCTION, procedure...)
function plain(s) {
  return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
var ALGO_CANON = (function () {
  var o = Object.create(null);
  "Fonction Procédure DEBUT FIN Si Alors Sinon FinSi Pour Faire FinPour Tant FinTantQue Répéter Jusqu'à Vrai Faux ET OU NON Retourner Lire Écrire".split(" ").forEach(function (w) {
    o[plain(w)] = w;
  });
  return o;
})();
var ALGO_LOWER = wordSet("de que div mod"); // written in lowercase in the manual: coloured, never rewritten
function lineAround(code, i) {
  var a = code.lastIndexOf("\n", i - 1) + 1;
  var b = code.indexOf("\n", i);
  if (b < 0) b = code.length;
  return code.slice(a, b).trim();
}
// is this word a keyword? DEBUT and FIN only when alone on their line (fin can be a variable)
function isKeyword(lang, kw, w, code, idx) {
  if (kw[w]) return true;
  if (lang !== "algo") return false;
  var p = plain(w);
  if (ALGO_LOWER[p]) return true;
  if (!ALGO_CANON[p]) return false;
  if (p === "fin" || p === "debut") return plain(lineAround(code, idx)) === p;
  return true;
}
// the text of one line with its keywords written like the manual (finsi -> FinSi); comments and strings are left alone
function fixAlgoCase(line) {
  var re = /(\{[^}]*\})|("[^"\n]*")|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g;
  var out = "";
  var m;
  while ((m = re.exec(line))) {
    if (m[3]) {
      var p = plain(m[3]);
      var c = ALGO_CANON[p];
      if (c && (p !== "fin" && p !== "debut" ? true : plain(line.trim()) === p)) out += c;
      else out += m[3];
    } else out += m[0];
  }
  return out;
}
// light colouring (keywords, comments) built with DOM nodes only; the text itself is never changed
function codeBlock(code, lang) {
  var pre = el("pre", "test-code" + (lang ? " code-" + lang : ""));
  var kw = KEYWORDS[lang];
  if (!kw) {
    pre.textContent = code;
    return pre;
  }
  var re =
    lang === "python"
      ? /(#[^\n]*)|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g
      : /(\{[^}]*\})|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g;
  pre.classList.add("has-ln"); // line numbers (CSS counter on .cl)
  var runKind = kindForCode(code);
  if (runKind) {
    // "Run" opposite the three dots: opens the animation of this very function
    var row = el("span", "code-run-row");
    var run = el("button", "code-run");
    run.type = "button";
    run.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
    run.append(el("span", "", ctx.getLang() === "ar" ? "تشغيل" : "Run"));
    run.title = (ctx.getLang() === "ar" ? "عرض بالرسم المتحرك · " : "Voir l’animation · ") + algoTitle(runKind, ctx.getLang());
    run.addEventListener("click", function () {
      openAlgoViz(runKind, vizOpts());
    });
    row.append(run);
    pre.append(row);
  }
  var line = el("span", "cl");
  pre.append(line);
  var m;
  while ((m = re.exec(code))) {
    if (m[1]) line.append(el("span", "tk-com", m[1]));
    else if (m[2] && kw[m[2]]) line.append(el("span", "tk-kw", m[2]));
    else if (m[0] === "\n") {
      pre.append(document.createTextNode("\n"));
      line = el("span", "cl");
      pre.append(line);
    } else line.append(document.createTextNode(m[0]));
  }
  return pre;
}
// one coloured line of code, for the animations
function codeLine(text, lang) {
  var frag = document.createDocumentFragment();
  var kw = KEYWORDS[lang];
  var re =
    lang === "python"
      ? /(#[^\n]*)|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g
      : /(\{[^}]*\})|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|([\s\S])/g;
  var m;
  while ((m = re.exec(text))) {
    if (m[1]) frag.append(el("span", "tk-com", m[1]));
    else if (m[2] && kw[m[2]]) frag.append(el("span", "tk-kw", m[2]));
    else frag.append(document.createTextNode(m[0]));
  }
  return frag;
}
// an algorithm / Python block of a lesson: the same dark code window as the web code (file tab with its logo,
// line numbers, colours), with the animation button when the function has one, and a copy icon
function progWindow(code, lang, noCopy) {
  var win = codeWindow(lang);
  win.showStatic(code);
  win.win.classList.add("code-" + lang); // the Algorithme / Python tabs above still show one and hide the other
  var runKind = kindForCode(code);
  if (runKind) {
    var run = runButton();
    run.querySelector(".pg-run-t").textContent = t("animBtn");
    run.title = (ctx.getLang() === "ar" ? "عرض بالرسم المتحرك · " : "Voir l’animation · ") + algoTitle(runKind, ctx.getLang());
    run.setAttribute("aria-label", run.title);
    run.addEventListener("click", function () {
      openAlgoViz(runKind, vizOpts());
    });
    win.bar.append(run);
  }
  win.bar.append(expandButton(function () {
    openCodeFull({ code: code, lang: lang, readOnly: true });
  }));
  if (!noCopy) win.bar.append(copyButton(code));
  return win.win;
}
function codePair(a, b) {
  var wrap = el("div", "code-pair");
  wrap.setAttribute("data-lang", codeLang);
  var tabs = el("div", "code-tabs");
  tabs.setAttribute("role", "group");
  ["algo", "python"].forEach(function (l) {
    var btn = el("button", "code-tab", CODE_LABEL[l]);
    btn.type = "button";
    btn.setAttribute("data-l", l);
    btn.setAttribute("aria-pressed", codeLang === l ? "true" : "false");
    btn.addEventListener("click", function () {
      setCodeLang(l);
    });
    tabs.append(btn);
  });
  wrap.append(tabs, progWindow(a.v, a.lang), progWindow(b.v, b.lang));
  return wrap;
}

function vizOpts() {
  return {
    el: el,
    codeLine: codeLine,
    lang: function () {
      return ctx.getLang();
    },
    codeLang: function () {
      return codeLang;
    },
    setCodeLang: setCodeLang,
  };
}

/* ---------------- web code: coloured blocks, and a live result frame for HTML ---------------- */
var WEB_KW = {
  js: wordSet("function var let const if else for while return new class this true false null undefined switch case break continue try catch typeof document window alert console"),
  php: wordSet("echo if else elseif foreach for while function return isset empty true false null include require array die exit as"),
  sql: wordSet("SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE DATABASE ALTER DROP ADD PRIMARY KEY FOREIGN REFERENCES NOT NULL AUTO_INCREMENT DEFAULT UNIQUE JOIN INNER LEFT ON GROUP BY ORDER ASC DESC AVG COUNT SUM MAX MIN AND OR LIKE IN AS DISTINCT HAVING INT VARCHAR CHAR DATE DATETIME DECIMAL LIMIT"),
};
function webBlock(code, lang) {
  var pre = el("pre", "test-code code-web-" + lang);
  var add = function (cls, txt) {
    pre.append(cls ? el("span", cls, txt) : document.createTextNode(txt));
  };
  var m;
  if (lang === "html" || lang === "htmlsrc") {
    var re = /(<!--[\s\S]*?-->)|(<\/?)([A-Za-z][\w-]*)|(>)|("[^"]*"|'[^']*')|([A-Za-z_:][\w:.-]*)(?==)|([\s\S])/g;
    var inTag = false;
    var rawTag = ""; // "style" or "script" while its opening tag is being read
    while ((m = re.exec(code))) {
      if (m[1]) add("tk-com", m[1]);
      else if (m[3]) {
        add("", m[2]);
        add("tk-kw", m[3]);
        inTag = true;
        rawTag = m[2] === "<" && /^(style|script)$/i.test(m[3]) ? m[3].toLowerCase() : "";
      } else if (m[4]) {
        add("", ">");
        inTag = false;
        if (rawTag) {
          // what is between <style> and </style> is CSS, between <script> and </script> is JavaScript: coloured as such
          var from = re.lastIndex;
          var endM = new RegExp("</" + rawTag + "\\b", "i").exec(code.slice(from));
          var to = endM ? from + endM.index : code.length;
          if (to > from) {
            var inner = webBlock(code.slice(from, to), rawTag === "style" ? "css" : "js");
            while (inner.firstChild) pre.append(inner.firstChild);
          }
          re.lastIndex = to;
          rawTag = "";
        }
      } else if (m[5] && inTag) add("tk-str", m[5]);
      else if (m[6] && inTag) add("tk-attr", m[6]);
      else add("", m[0]);
    }
  } else if (lang === "algo" || lang === "python") {
    var kwp = KEYWORDS[lang];
    var rp = lang === "python" ? /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|([A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ_0-9]*)|(\d+(?:\.\d+)?)|([\s\S])/g : /(\{[^}]*\})|("[^"\n]*")|([A-Za-zÀ-ÿ_'][A-Za-zÀ-ÿ_0-9']*)|(\d+(?:\.\d+)?)|([\s\S])/g;
    while ((m = rp.exec(code))) {
      if (m[1]) add("tk-com", m[1]);
      else if (m[2]) add("tk-str", m[2]);
      else if (m[3]) add(isKeyword(lang, kwp, m[3], code, m.index) ? "tk-kw" : "", m[3]);
      else if (m[4]) add("tk-num", m[4]);
      else add("", m[0]);
    }
  } else if (lang === "css") {
    var rc = /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(#[0-9a-fA-F]{3,8}\b)|(-?\d*\.?\d+(?:px|em|rem|%|vh|vw|vmin|vmax|ch|ms|s|deg|fr)?(?![\w-]))|([\w-]+)|([{}])|([\s\S])/g;
    var depth = 0;
    while ((m = rc.exec(code))) {
      if (m[1]) add("tk-com", m[1]);
      else if (m[2] || m[3]) add("tk-str", m[2] || m[3]);
      else if (m[4]) add("tk-num", m[4]);
      else if (m[6]) {
        depth += m[6] === "{" ? 1 : -1;
        add("", m[6]);
      } else if (m[5]) {
        if (depth > 0 && /^\s*:/.test(code.slice(rc.lastIndex)) ) add("tk-attr", m[5]);
        else if (depth === 0) add("tk-kw", m[5]);
        else add("", m[5]);
      } else add("", m[0]);
    }
  } else {
    var kw = WEB_KW[lang] || {};
    var ci = lang === "sql";
    var rg = lang === "sql" ? /(--[^\n]*|\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(\$?[A-Za-z_][\w]*)|([\s\S])/g : /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\$?[A-Za-z_][\w]*)|([\s\S])/g;
    while ((m = rg.exec(code))) {
      if (m[1]) add("tk-com", m[1]);
      else if (m[2]) add("tk-str", m[2]);
      else if (m[3]) {
        var w = ci ? m[3].toUpperCase() : m[3];
        if (kw[w]) add("tk-kw", m[3]);
        else if (m[3].charAt(0) === "$") add("tk-attr", m[3]);
        else add("", m[3]);
      } else add("", m[0]);
    }
  }
  return pre;
}
var LANG_ICON = {
  html: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#e34f26" d="M3 2l1.7 19L12 23l7.3-2L21 2z"/><text x="12" y="17" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial,sans-serif">5</text></svg>',
  css: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#1572b6" d="M3 2l1.7 19L12 23l7.3-2L21 2z"/><text x="12" y="17" font-size="11" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial,sans-serif">3</text></svg>',
  js: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="3" fill="#f7df1e"/><text x="12.5" y="17" font-size="10" font-weight="800" fill="#1b1b1b" text-anchor="middle" font-family="Arial,sans-serif">JS</text></svg>',
  php: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><ellipse cx="12" cy="12" rx="11" ry="7" fill="#777bb4"/><text x="12" y="14.6" font-size="7.5" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial,sans-serif">php</text></svg>',
  sql: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="#7ee0c3" stroke-width="1.8"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>',
};
LANG_ICON.python = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4" fill="#3776ab"/><text x="12" y="16.4" font-size="10" font-weight="800" fill="#ffd43b" text-anchor="middle" font-family="Arial,sans-serif">Py</text></svg>';
LANG_ICON.algo = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#f5a524" d="M12 1.5l10.5 10.5L12 22.5 1.5 12z"/><text x="12" y="15.6" font-size="9.5" font-weight="800" fill="#2a1a00" text-anchor="middle" font-family="Arial,sans-serif">A</text></svg>';
var RUN_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
// every button that opens the editor looks the same on the whole site: green, same pencil icon, same words
var SW_ICON_ATTR = 'viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
var SW_ICON = {
  editor: "<svg " + SW_ICON_ATTR + '><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>',
  task: "<svg " + SW_ICON_ATTR + '><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4"/></svg>',
  exp: "<svg " + SW_ICON_ATTR + '><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/></svg>',
  mine: "<svg " + SW_ICON_ATTR + '><rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M8 21h8M12 17v4"/></svg>',
  clock: "<svg " + SW_ICON_ATTR + '><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg>',
  play: "<svg " + SW_ICON_ATTR + '><path d="M7 4.5v15l12-7.5z"/></svg>',
  pause: "<svg " + SW_ICON_ATTR + '><path d="M8 5v14M16 5v14"/></svg>',
  check: "<svg " + SW_ICON_ATTR + '><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  bulb: "<svg " + SW_ICON_ATTR + '><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
};
// the orange "start the chrono" alert shown outside the editor (devoir page, exercises): same colour, icon and words everywhere
function timerAlert(btn) {
  var d = el("div", "tm-alert");
  var i = el("span", "tm-alert-ico");
  i.innerHTML = SW_ICON.clock; // static, trusted SVG
  d.append(i, el("span", "tm-alert-t", t("tmWarn")));
  if (btn) {
    btn.className = "tm-alert-go";
    btn.innerHTML = SW_ICON.play; // static, trusted SVG
    d.append(btn);
  }
  return d;
}
// a switch button: an icon and a word (on phones only the pressed one keeps its word)
function tabButton(key, label) {
  var b = el("button", "pg-vw");
  b.type = "button";
  b.innerHTML = SW_ICON[key] || ""; // static, trusted SVG
  b.append(el("span", "pg-vw-t", label));
  b.title = label;
  b.setAttribute("aria-label", label);
  return b;
}
var EDITOR_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
function editorButton(big) {
  var b = el("button", "pg-run pg-editor" + (big ? " is-big" : ""));
  b.type = "button";
  b.innerHTML = EDITOR_ICON; // static, trusted SVG
  b.append(el("span", "pg-run-t", t("openEditor")));
  b.title = t("openEditor");
  b.setAttribute("aria-label", t("openEditor"));
  return b;
}
function runButton() {
  var b = el("button", "pg-run");
  b.type = "button";
  b.innerHTML = RUN_ICON; // static, trusted SVG
  b.append(el("span", "pg-run-t", t("tryIt")));
  b.title = t("tryIt");
  b.setAttribute("aria-label", t("tryIt"));
  return b;
}
var COPY_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>';
var CHECK_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// solutions are for reading: an icon that copies the code (the code itself cannot be edited there)
function copyButton(code) {
  var b = el("button", "pg-copy");
  b.type = "button";
  b.innerHTML = COPY_ICON; // static, trusted SVG
  b.title = t("copyCode");
  b.setAttribute("aria-label", t("copyCode"));
  b.addEventListener("click", function () {
    function done() {
      b.innerHTML = CHECK_ICON;
      b.classList.add("is-done");
      b.title = t("copied");
      setTimeout(function () {
        b.innerHTML = COPY_ICON;
        b.classList.remove("is-done");
        b.title = t("copyCode");
      }, 1500);
    }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = code;
      ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
      document.body.append(ta);
      ta.select();
      try {
        document.execCommand("copy");
        done();
      } catch (e) {}
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, fallback);
    else fallback();
  });
  return b;
}
var FILE_NAME = { algo: "algorithme", python: "programme.py", html: "index.html", htmlsrc: "index.html", css: "styles.css", js: "app.js", php: "page.php", sql: "requete.sql" };
// the files of a web exercise: index.html first, then the CSS and JS files its statement names (style.css, script.js, css/app.css...)
function webFilesOf(ex) {
  var names = [];
  var add = function (n) {
    n = String(n && typeof n === "object" ? n.name || "" : n || "").trim();
    if (/^(?:[\w-]+\/){0,2}[\w-]+\.(css|js)$/i.test(n) && names.indexOf(n) < 0) names.push(n);
  };
  if (Array.isArray(ex.files)) ex.files.forEach(add);
  String(ex.statement || "").replace(/(?:^|[^\w./-])((?:[A-Za-z0-9_-]+\/){0,2}[A-Za-z0-9_-]+\.(?:css|js))(?![\w/-]|\.\w)/gi, function (all, name) {
    add(name);
    return all;
  });
  names.sort(function (x, y) {
    return (/\.css$/i.test(x) ? 0 : 1) - (/\.css$/i.test(y) ? 0 : 1); // css before js, otherwise the order of the statement
  });
  return ["index.html"].concat(names.slice(0, 3));
}
function webTokens(code, lang) {
  var pre = webBlock(code, lang);
  var f = document.createDocumentFragment();
  while (pre.firstChild) f.append(pre.firstChild);
  return f;
}
// the code window is light by default; the choice (dark) is remembered and set on <html data-code="dark">
function codeThemeGet() {
  try {
    return window.localStorage.getItem("cl.codeTheme") === "dark" ? "dark" : "light";
  } catch (e) {
    return "light";
  }
}
function codeThemeApply(v) {
  if (v === "dark") document.documentElement.setAttribute("data-code", "dark");
  else document.documentElement.removeAttribute("data-code");
  window.dispatchEvent(new CustomEvent("cl-codetheme"));
}
codeThemeApply(codeThemeGet());
function codeThemeButton() {
  var b = el("button", "code-theme");
  b.type = "button";
  function paint() {
    var dark = codeThemeGet() === "dark";
    b.textContent = dark ? "☀" : "☾";
    b.title = t(dark ? "codeThemeLight" : "codeThemeDark");
    b.setAttribute("aria-label", b.title);
  }
  b.addEventListener("click", function () {
    var v = codeThemeGet() === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem("cl.codeTheme", v);
    } catch (e) {}
    codeThemeApply(v);
  });
  window.addEventListener("cl-codetheme", function () {
    if (document.body.contains(b)) paint();
  });
  paint();
  return b;
}
function dots() {
  var d = el("span", "pg-dots");
  d.append(el("i"), el("i"), el("i"));
  return d;
}
function lineNumbers(code) {
  var n = String(code).split("\n").length;
  var out = [];
  for (var i = 1; i <= n; i++) out.push(i);
  return out.join("\n");
}
// a dark code window: three dots, file tab, line numbers, and the code coloured as it is typed (a transparent textarea over a coloured copy)
function codeWindow(lang, opts) {
  var win = el("div", "pg-win pg-code");
  var bar = el("div", "pg-bar");
  var fname = FILE_NAME[lang] || "code";
  var tab = el("span", "pg-tab");
  var ico = el("span", "pg-ico");
  ico.innerHTML = LANG_ICON[lang === "htmlsrc" ? "html" : lang] || ""; // static, trusted SVG
  var tabFull = el("span", "pg-tab-full", fname);
  var tabShort = el("span", "pg-tab-short", fname.slice(0, 3) + "…");
  tab.append(ico, tabFull, tabShort);
  tab.title = fname;
  win.setAttribute("data-lang", lang);
  bar.append(dots(), tab);
  var right = el("span", "pg-bar-r");
  bar.append(right);
  right.append(codeThemeButton());
  var body = el("div", "pg-body");
  var gutter = el("pre", "pg-gutter");
  gutter.setAttribute("aria-hidden", "true");
  var edit = el("div", "pg-edit");
  body.append(gutter, edit);
  var lintBar = el("button", "pg-lint"); // the first mistake found, under the code
  lintBar.type = "button";
  lintBar.hidden = true;
  win.append(bar, body, lintBar);
  var api = { win: win, bar: right, body: body, edit: edit, gutter: gutter };
  // ---- mistakes found while typing (a tag never closed, an unknown CSS property, a missing bracket...):
  // the line stays marked (number, band, message) until it is fixed
  var band = el("div", "pg-errs");
  band.setAttribute("aria-hidden", "true");
  var bandIn = el("div", "pg-errs-in");
  band.append(bandIn);
  var lintOn = null; // the field whose mistakes are shown
  function uiLang() {
    return ctx && ctx.getLang ? ctx.getLang() : "fr";
  }
  function setGutter(code, errs) {
    var bad = {};
    (errs || []).forEach(function (e) {
      bad[e.line] = true;
    });
    var n = String(code).split("\n").length;
    gutter.textContent = "";
    for (var k = 1; k <= n; k++) {
      gutter.append(bad[k] ? el("span", "pg-ln-err", String(k)) : document.createTextNode(String(k)));
      if (k < n) gutter.append(document.createTextNode("\n"));
    }
  }
  function lineMetrics(st) {
    var cs = window.getComputedStyle ? window.getComputedStyle(st.hl) : null;
    return { lh: (cs && parseFloat(cs.lineHeight)) || 20.925, pt: (cs && parseFloat(cs.paddingTop)) || 12 };
  }
  function showLint(st) {
    lintOn = st;
    setGutter(st.ta.value, st.errs);
    bandIn.textContent = "";
    var mt = lineMetrics(st);
    st.errs.forEach(function (e) {
      var d = el("div", "pg-err-line");
      d.style.top = mt.pt + (e.line - 1) * mt.lh + "px";
      d.style.height = mt.lh + "px";
      bandIn.append(d);
    });
    bandIn.style.transform = "translateY(" + -st.ta.scrollTop + "px)";
    if (!st.errs.length) {
      lintBar.hidden = true;
      return;
    }
    var first = st.errs[0];
    lintBar.hidden = false;
    lintBar.textContent = "";
    lintBar.setAttribute("dir", "auto");
    lintBar.append(
      el("b", "", "⚠ " + (uiLang() === "ar" ? "السطر " : "Ligne ") + first.line),
      el("span", "", first.msg + (st.errs.length > 1 ? "  (+" + (st.errs.length - 1) + ")" : ""))
    );
  }
  function lintField(st) {
    var lg = st.lang();
    st.errs = lg === "html" || lg === "htmlsrc" || lg === "css" || lg === "js" ? lintWeb(st.ta.value, lg, uiLang()) : [];
    if (st.badge) st.badge.classList.toggle("has-err", st.errs.length > 0);
    if (lintOn === st) showLint(st);
  }
  // checked a moment after the last key, so nothing flashes red while the student is still typing
  function watch(st) {
    st.errs = [];
    st.ta.addEventListener("input", function () {
      clearTimeout(st.timer);
      st.timer = setTimeout(function () {
        lintField(st);
      }, 800);
    });
    st.ta.addEventListener("scroll", function () {
      if (lintOn === st) bandIn.style.transform = "translateY(" + -st.ta.scrollTop + "px)";
    });
    setTimeout(function () {
      lintField(st); // a saved draft may already hold mistakes
    }, 0);
  }
  lintBar.addEventListener("click", function () {
    if (!lintOn || !lintOn.errs.length) return;
    var ta = lintOn.ta;
    var pos = 0;
    for (var k = 1; k < lintOn.errs[0].line; k++) pos = ta.value.indexOf("\n", pos) + 1;
    ta.focus();
    ta.setSelectionRange(pos, pos);
    ta.scrollTop = Math.max(0, (lintOn.errs[0].line - 3) * lineMetrics(lintOn).lh);
  });
  // the language of the window can change (algorithm <-> Python): the tab, its logo and the colours follow
  api.setLang = function (l) {
    lang = l;
    var nm = FILE_NAME[l] || "code";
    ico.innerHTML = LANG_ICON[l] || ""; // static, trusted SVG
    tabFull.textContent = nm;
    tabShort.textContent = nm.slice(0, 3) + "…";
    tab.title = nm;
    win.setAttribute("data-lang", l);
    if (api.paint) api.paint();
    if (lintOn) lintField(lintOn);
  };
  // static code (the lesson examples)
  api.showStatic = function (code) {
    edit.textContent = "";
    var pre = el("pre", "pg-hl pg-static");
    pre.append(webTokens(code, lang));
    edit.append(pre);
    gutter.textContent = lineNumbers(code);
  };
  // editable code: ta is the real field
  api.useField = function (ta) {
    edit.textContent = "";
    var hl = el("pre", "pg-hl");
    hl.setAttribute("aria-hidden", "true");
    ta.classList.add("pg-ta");
    ta.setAttribute("wrap", "off");
    edit.append(band, hl, ta);
    var st = {
      ta: ta,
      hl: hl,
      lang: function () {
        return lang;
      },
      errs: [],
      timer: 0,
    };
    lintOn = st;
    function paint() {
      var v = ta.value;
      hl.textContent = "";
      hl.append(webTokens(v, lang));
      hl.append(document.createTextNode("\u200b"));
      setGutter(v, st.errs);
    }
    ta.addEventListener("input", paint);
    ta.addEventListener("scroll", function () {
      hl.scrollLeft = ta.scrollLeft;
      hl.scrollTop = ta.scrollTop;
      gutter.scrollTop = ta.scrollTop; // line numbers follow the code
    });
    api.paint = paint;
    paint();
    watch(st);
  };
  // several files side by side, like the tabs of a real editor (index.html, style.css, script.js): only the logo and the name change.
  // files: [{ id, name, lang, ta }]. Only the text of the open file is shown, and each one is coloured by its own language.
  // The list can change afterwards: addFile / removeFile (index.html, the first one, stays).
  api.useFiles = function (files, onSwitch) {
    edit.textContent = "";
    if (tab.parentNode) tab.remove();
    edit.append(band);
    var tabs = el("span", "pg-tabs");
    tabs.setAttribute("role", "tablist");
    var views = [];
    var cur = 0;
    function show(i, focus) {
      if (!views[i]) return;
      cur = i;
      views.forEach(function (v, k) {
        v.btn.classList.toggle("is-on", k === i);
        v.btn.setAttribute("aria-selected", k === i ? "true" : "false");
        v.hl.classList.toggle("is-off", k !== i);
        v.ta.classList.toggle("is-off", k !== i);
      });
      lang = files[i].lang;
      win.setAttribute("data-lang", lang);
      api.paint = views[i].paint;
      views[i].paint();
      showLint(views[i].st);
      if (focus) views[i].ta.focus();
      if (onSwitch) onSwitch(i);
    }
    function mount(f) {
      var hl = el("pre", "pg-hl");
      hl.setAttribute("aria-hidden", "true");
      f.ta.classList.add("pg-ta");
      f.ta.setAttribute("wrap", "off");
      if (views.length) {
        hl.classList.add("is-off"); // a file added later waits for its tab to be opened
        f.ta.classList.add("is-off");
      }
      edit.append(hl, f.ta);
      var btn = el("button", "pg-tab pg-tab-btn");
      btn.type = "button";
      btn.setAttribute("role", "tab");
      var ic = el("span", "pg-ico");
      ic.innerHTML = LANG_ICON[f.lang] || ""; // static, trusted SVG
      var full = el("span", "pg-tab-full", f.name);
      var short = el("span", "pg-tab-short", f.name.slice(0, 3) + "…");
      btn.append(ic, full, short);
      btn.title = f.name;
      var v = { hl: hl, ta: f.ta, btn: btn, full: full, short: short };
      btn.addEventListener("click", function () {
        show(views.indexOf(v), true);
      });
      tabs.append(btn);
      v.st = {
        ta: f.ta,
        hl: hl,
        lang: function () {
          return f.lang;
        },
        errs: [],
        timer: 0,
        badge: btn,
      };
      v.paint = function () {
        var val = f.ta.value;
        hl.textContent = "";
        hl.append(webTokens(val, f.lang));
        hl.append(document.createTextNode("\u200b"));
        if (views[cur] === v) setGutter(val, v.st.errs);
      };
      f.ta.addEventListener("input", v.paint);
      f.ta.addEventListener("scroll", function () {
        hl.scrollLeft = f.ta.scrollLeft;
        hl.scrollTop = f.ta.scrollTop;
        if (views[cur] === v) gutter.scrollTop = f.ta.scrollTop;
      });
      watch(v.st);
      views.push(v);
    }
    files.forEach(mount);
    bar.insertBefore(tabs, right);
    api.show = show;
    api.addFile = function (f, select) {
      files.push(f);
      mount(f);
      if (select) show(files.length - 1, true);
    };
    api.removeFile = function (f) {
      var k = files.indexOf(f);
      if (k < 1) return; // index.html stays
      var v = views[k];
      clearTimeout(v.st.timer);
      v.hl.remove();
      v.ta.remove();
      v.btn.remove();
      files.splice(k, 1);
      views.splice(k, 1);
      if (cur === k) show(Math.min(k, views.length - 1), false);
      else if (cur > k) cur--;
    };
    api.showFile = function (f) {
      var k = files.indexOf(f);
      if (k >= 0) show(k, true);
    };
    api.renameFile = function (f, name) {
      var k = files.indexOf(f);
      if (k < 1) return; // the extension never changes, so the colours and the logo stay
      f.name = name;
      views[k].full.textContent = name;
      views[k].short.textContent = name.slice(0, 3) + "…";
      views[k].btn.title = name;
    };
    api.current = function () {
      return files[cur];
    };
    show(0, false);
  };
  return api;
}
// the page the student's code makes, in a sandboxed frame (its scripts cannot reach this page)
var liveSeq = 0;
function liveFrame(getCode, title, dbh) {
  var wrap = el("div", "live-frame pg-win");
  var bar = el("div", "live-bar pg-bar");
  bar.append(dots());
  var url = el("span", "live-url");
  url.append(el("i", "live-dot"), document.createTextNode(title || t("liveTitle")));
  bar.append(url);
  var reload = el("button", "live-reload", "↻");
  reload.type = "button";
  reload.title = t("liveReload");
  reload.setAttribute("aria-label", t("liveReload"));
  bar.append(reload);
  var empty = el("p", "live-empty", t("liveEmpty"));
  var frame = null;
  var timer = null;
  var gen = 0; // number of the last paint
  var acked = 0; // last paint the frame confirmed (it ran a small script that tells us the page really rendered)
  var tries = 0;
  var token = "cl-live-" + ++liveSeq + "-";
  var wasHere = false;
  function onMsg(e) {
    if (wasHere && !wrap.isConnected) {
      window.removeEventListener("message", onMsg);
      return;
    }
    if (frame && e.source === frame.contentWindow && e.data === token + gen) acked = gen;
    // the page of the student asks its database (window.db.query / window.db.run): answered here, from the engine
    var d = e.data;
    if (dbh && d && typeof d === "object" && d.clDb && frame && e.source === frame.contentWindow) {
      var src = e.source;
      var reply = function (o) {
        try {
          src.postMessage(Object.assign({ clDb: 1, id: d.id }, o), "*");
        } catch (x) {}
      };
      dbh.get().then(
        function (eng) {
          try {
            var r = eng.query(String(d.sql || ""));
            reply({ res: d.clDb === "query" ? { rows: r.rows } : { affected: r.affected, lastId: r.lastId } });
          } catch (x) {
            reply({ err: friendlyDb(x) });
          }
        },
        function () {
          reply({ err: "Base de données indisponible." });
        }
      );
    }
  }
  window.addEventListener("message", onMsg);
  // every paint builds a brand new frame: some browsers leave a frame blank when its page is replaced while it is shown,
  // or when it was filled before it reached the page. The page tells us when it has rendered; if it does not, we paint again.
  function paint(isRetry) {
    if (wrap.isConnected) wasHere = true;
    var code = String(getCode() || "");
    var blank = !code.trim();
    empty.hidden = !blank;
    gen++;
    var mine = gen;
    if (!isRetry) tries = 0;
    var nf = null;
    if (!blank) {
      nf = document.createElement("iframe");
      nf.className = "live-iframe";
      nf.setAttribute("sandbox", "allow-scripts allow-modals");
      nf.setAttribute("title", t("liveTitle"));
      if (dbh) code = withDbBridge(code);
      nf.srcdoc = (/<!doctype/i.test(code) ? "" : "<!doctype html>") + code + "\n<script>try{parent.postMessage(" + JSON.stringify(token + mine) + ',"*")}catch(e){}</scr' + "ipt>";
    }
    if (frame && frame.parentNode) {
      if (nf) frame.replaceWith(nf);
      else frame.remove();
    } else if (nf) wrap.append(nf);
    frame = nf;
    if (nf) {
      setTimeout(function () {
        if (gen !== mine || acked === mine || !wrap.isConnected) return;
        if (tries < 4) {
          tries++;
          paint(true); // nothing came back: try again
        }
      }, 700);
    }
  }
  reload.addEventListener("click", function () {
    paint();
  });
  wrap.append(bar, empty);
  paint();
  // first time on screen (or back on screen without a confirmed page): paint again
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && acked !== gen && String(getCode() || "").trim()) paint();
      });
    });
    io.observe(wrap);
  }
  return {
    wrap: wrap,
    update: function () {
      clearTimeout(timer);
      timer = setTimeout(paint, 250);
    },
  };
}
// window.db for the page in the result frame: query(sql) -> Promise of the rows, run(sql) -> Promise of { affected, lastId }
var DB_BRIDGE =
  "<script>(function(){var n=0,p={};window.addEventListener('message',function(e){var d=e.data;if(d&&d.clDb&&p[d.id]){var x=p[d.id];delete p[d.id];if(d.err)x.j(new Error(d.err));else x.r(d.res)}});function c(o,s){return new Promise(function(r,j){var i=++n;p[i]={r:r,j:j};parent.postMessage({clDb:o,id:i,sql:String(s)},'*')})}window.db={query:function(s){return c('query',s).then(function(r){return r.rows})},run:function(s){return c('run',s)}}})()</scr" + "ipt>";
function withDbBridge(code) {
  var m = /<head[^>]*>/i.exec(code) || /<html[^>]*>/i.exec(code) || /<!doctype[^>]*>/i.exec(code);
  if (!m) return DB_BRIDGE + code;
  var at = m.index + m[0].length;
  return code.slice(0, at) + DB_BRIDGE + code.slice(at);
}
function friendlyDb(e) {
  return String((e && e.message) || e || "").replace(/^Error:\s*/, "");
}
// the database of one scope: the engine starts when it is first needed; the text of the base is kept in this browser and in the account
var dbHandles = {};
function dbHandle(scope, workId) {
  if (dbHandles[scope]) return dbHandles[scope];
  var key = "cl.db." + scope;
  var timer = 0;
  var p = null;
  var h = {
    get: function () {
      if (p) return p;
      p = loadSql().then(function (SQL) {
        var dump = "";
        try {
          dump = window.localStorage.getItem(key) || "";
        } catch (e) {}
        var eng = createEngine(SQL, dump);
        eng.onChange(function () {
          clearTimeout(timer);
          timer = setTimeout(function () {
            try {
              window.localStorage.setItem(key, eng.toDump());
            } catch (e) {}
            if (workId) workTouch(workId);
          }, 500);
        });
        return eng;
      });
      p.catch(function () {
        p = null;
      });
      return p;
    },
  };
  dbHandles[scope] = h;
  return h;
}
var WEB_SYMBOLS = [["<", "<"], [">", ">"], ["</", "</"], ["\"", "\""], ["=", "="], ["/>", "/>"]];
function webTools(ta, getTitle) {
  var tools = el("div", "ex-tools pg-tools");
  WEB_SYMBOLS.forEach(function (b) {
    var btn = el("button", "ex-tool is-sym", b[0]);
    btn.type = "button";
    btn.title = b[0];
    btn.setAttribute("aria-label", b[0]);
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
    });
    btn.addEventListener("click", function () {
      ta.focus();
      insertSym(ta, b[0]);
    });
    tools.append(btn);
  });
  tools.append(skeletonButton(ta, getTitle || function () {
    return "Ma page";
  }));
  tools.append(reindentButton(ta));
  return tools;
}
// the base of every HTML page, written for the student: doctype, html, head (charset, title) and an empty body
function escHtml(v) {
  return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function skeletonHtml(title, inner) {
  var body = inner ? String(inner).replace(/\s+$/, "").split("\n").map(function (l) {
    return l ? "  " + l : l;
  }).join("\n") : "  ";
  return '<!doctype html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <title>' + escHtml(title) + "</title>\n</head>\n<body>\n" + body + "\n</body>\n</html>";
}
// the page title that fits the exercise: the tab title the statement asks for, else the main title of the expected page, else the chapter title
function starterTitle(ch, ex) {
  var st = String(ex.statement || "");
  var m = /titre de l['’]onglet[^«"\n]{0,30}«\s*([^»]+?)\s*»/i.exec(st);
  if (m) return m[1];
  var view = /```htmlview\n?([\s\S]*?)```/.exec(st);
  if (view) {
    var tt = /<title>([^<]+)<\/title>/i.exec(view[1]) || /<h1[^>]*>([^<]+)<\/h1>/i.exec(view[1]);
    if (tt) return tt[1].trim();
  }
  return chapterTitle(ch) || "";
}
// exercises about the skeleton itself, or that give a page to correct, start empty
function wantsStarter(ex) {
  if (ex.starter === "none") return false;
  var st = String(ex.statement || "");
  return !/```htmlsrc/.test(st) && !/minimale/i.test(st);
}
function skeletonCaret(code) {
  var i = code.indexOf("<body>\n");
  return i < 0 ? code.length : i + "<body>\n".length + 2;
}
function skeletonButton(ta, getTitle) {
  var btn = el("button", "ex-tool is-reindent is-skel", "⟨/⟩ " + t("skeleton"));
  btn.type = "button";
  btn.title = t("skeletonTitle");
  btn.setAttribute("aria-label", t("skeletonTitle"));
  btn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
  });
  btn.addEventListener("click", function () {
    var v = ta.value;
    if (/<html[\s>]/i.test(v) || /<!doctype/i.test(v)) return; // already a full page
    var code = skeletonHtml(getTitle(), v.trim() ? v : "");
    ta.focus();
    ta.setSelectionRange(0, v.length);
    editText(ta, code);
    var c = v.trim() ? code.length : skeletonCaret(code);
    ta.setSelectionRange(c, c);
  });
  return btn;
}
// adds the <link> / <script> lines for the other CSS and JS files of the exam (before </head> when there is one)
function linkFilesButton(ta, refs) {
  var btn = el("button", "ex-tool is-reindent is-skel", "⟨/⟩ " + t("linkFiles"));
  btn.type = "button";
  btn.title = t("linkFilesTitle");
  btn.setAttribute("aria-label", t("linkFilesTitle"));
  btn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
  });
  btn.addEventListener("click", function () {
    var v = ta.value;
    var lines = refs
      .filter(function (r) {
        return v.indexOf(r.name) < 0; // already linked
      })
      .map(function (r) {
        return r.lang === "css" ? '<link rel="stylesheet" href="' + r.name + '">' : '<script src="' + r.name + '"></script>';
      });
    if (!lines.length) return;
    ta.focus();
    var i = v.search(/<\/head>/i);
    if (i >= 0) {
      ta.setSelectionRange(i, i);
      editText(ta, "  " + lines.join("\n  ") + "\n");
    } else {
      editText(ta, lines.join("\n") + "\n");
    }
  });
  return btn;
}
// CSS / JS file: one level per open { ( [
function reindentBraces(code) {
  var depth = 0;
  return String(code)
    .split("\n")
    .map(function (line) {
      var tl = line.trim();
      if (!tl) return "";
      var lead = (/^[})\]]+/.exec(tl) || [""])[0].length;
      var out = "  ".repeat(Math.max(0, depth - lead)) + tl;
      depth = Math.max(0, depth + (tl.match(/[{(\[]/g) || []).length - (tl.match(/[})\]]/g) || []).length);
      return out;
    })
    .join("\n");
}
var FILE_SYMBOLS = {
  html: ["<", ">", "</", '"', "=", "/>"],
  css: ["{", "}", ":", ";", "#", ".", '"'],
  js: ["{", "}", "(", ")", "[", "]", ";", '"', "="],
  php: ["<?php", "?>", "$", ";", "(", ")", "{", "}", '"', "="],
  python: ["(", ")", "[", "]", ":", "=", '"', "#"],
};
// the symbol bar of a window with several files: it follows the open tab
function fileTools(files, getTitle, extra) {
  var tools = el("div", "ex-tools pg-tools");
  function sync(i) {
    tools.textContent = "";
    var f = files[i];
    (FILE_SYMBOLS[f.lang] || FILE_SYMBOLS.html).forEach(function (sym) {
      var btn = el("button", "ex-tool is-sym", sym);
      btn.type = "button";
      btn.title = sym;
      btn.setAttribute("aria-label", sym);
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
      });
      btn.addEventListener("click", function () {
        f.ta.focus();
        insertSym(f.ta, sym);
      });
      tools.append(btn);
    });
    if (f.lang === "html") {
      tools.append(skeletonButton(f.ta, getTitle));
      var refs = files.filter(function (x) {
        return x !== f && (x.lang === "css" || x.lang === "js") && x.name;
      });
      if (refs.length) tools.append(linkFilesButton(f.ta, refs));
    }
    if (f.lang !== "python") tools.append(reindentButton(f.ta, f.lang === "html" ? null : reindentBraces)); // Python: the indentation is the syntax, no automatic re-indent
    if (extra) extra(f, tools);
  }
  return { el: tools, sync: sync };
}
// a code field for one more file of the exercise (style.css, script.js): saved with the others as answer 1, 2...
function fileField(ch, ex, k, onInput) {
  var dk = ch.id + "/" + ex.id + "#" + k;
  var ta = el("textarea", "ex-answer");
  ta.rows = 4;
  ta.maxLength = ANSWER_MAX;
  ta.spellcheck = false;
  ta.setAttribute("autocapitalize", "off");
  ta.setAttribute("autocorrect", "off");
  ta.setAttribute("autocomplete", "off");
  ta.setAttribute("dir", "ltr");
  ta.value = drafts[dk] || "";
  codeEditor(ta, true);
  ta.addEventListener("input", function () {
    drafts[dk] = ta.value;
    queueSave(ch.id, ex.id);
    onInput();
  });
  ta.addEventListener("blur", function () {
    flushSave(ch.id, ex.id);
  });
  return ta;
}
function reindentButton(ta, fn) {
  var btn = el("button", "ex-tool is-reindent", "≡ " + t("reindent"));
  btn.type = "button";
  btn.title = t("reindent");
  btn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
  });
  btn.addEventListener("click", function () {
    reindentField(ta, fn);
  });
  return btn;
}
// the playground: the screen split in two, code on one side, the page it makes on the other, live
function openPlayground(opts) {
  var old = document.querySelector(".pg-modal");
  if (old) old.remove();
  var ov = el("div", "pg-modal");
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  var card = el("div", "pg-modal-card");
  var multi = Array.isArray(opts.files);
  function newField(value) {
    var f = el("textarea", "ex-answer");
    f.value = value || "";
    f.spellcheck = false;
    f.setAttribute("dir", "ltr");
    f.setAttribute("autocapitalize", "off");
    f.setAttribute("autocorrect", "off");
    f.maxLength = ANSWER_MAX;
    if (opts.py) codeEditor(f, false, true);
    else codeEditor(f, true);
    return f;
  }
  var ta = newField(multi ? opts.files[0].value : opts.code);
  var pfiles = multi
    ? opts.files.map(function (f, i) {
        return { id: f.id, name: f.name, lang: f.lang, ta: i === 0 ? ta : newField(f.value) };
      })
    : [{ ta: ta }];
  var win = codeWindow(opts.py ? "python" : "html");
  var wrapL = el("div", "ex-box");
  wrapL.append(win.win);
  var fxm = null; // the explorer of the files (only for the exercises that give files)
  var pyActive = 0;
  var runPy = function () {
    // like Thonny: runs the open file (if it is not a .py file, the first .py file)
    if (!opts.onRun) return;
    var cur = pfiles[pyActive] && /\.py$/i.test(pfiles[pyActive].name) ? pfiles[pyActive] : pfiles.filter(function (f) { return /\.py$/i.test(f.name); })[0];
    if (!cur) return;
    if (devSetView) devSetView("mine");
    opts.onRun(
      pfiles.map(function (f) {
        return { name: f.name, code: f.ta.value };
      }),
      cur.name
    );
  };
  var pyExtra = function (f, tools) {
    var uiName = (pfiles.filter(function (x) { return /\.ui$/i.test(x.name); })[0] || {}).name || "interface.ui";
    var uf = pfiles.filter(function (x) {
      return /\.ui$/i.test(x.name);
    })[0];
    if (uf) {
      var dz = el("button", "ex-tool is-reindent is-skel");
      dz.type = "button";
      dz.title = t("pyDesignerTitle");
      dz.setAttribute("aria-label", t("pyDesignerTitle"));
      dz.append(el("span", "", "▦ " + t("pyDesigner")));
      dz.addEventListener("pointerdown", function (e) {
        e.preventDefault();
      });
      dz.addEventListener("click", function () {
        import("./designer.js?v=2").then(function (m) {
          m.openDesigner({
            xml: uf.ta.value,
            fileName: uf.name,
            lang: ctx && ctx.getLang && ctx.getLang() === "ar" ? "ar" : "fr",
            // the drawing is saved in the .ui file, like any other change of a file
            onChange: function (xml) {
              uf.ta.value = xml;
              uf.ta.dispatchEvent(new Event("input", { bubbles: true }));
            },
          });
        });
      });
      tools.append(dz);
    }
    if (/\.py$/i.test(f.name)) {
      tools.append(pyInsertButton(f.ta, t("pySkel"), t("pySkelTitle"), pySkeleton(uiName)));
      tools.append(pyInsertButton(f.ta, t("pySkelClass"), t("pySkelClassTitle"), pySkeletonClass(uiName)));
    }
    var go = el("button", "ex-tool is-run");
    go.type = "button";
    go.title = t("pyRunTitle");
    go.setAttribute("aria-label", t("pyRunTitle"));
    go.append(el("span", "", "▶ " + t("pyRun")));
    go.addEventListener("pointerdown", function (e) {
      e.preventDefault();
    });
    go.addEventListener("click", runPy);
    tools.append(go);
  };
  if (multi) {
    var ptools = fileTools(
      pfiles,
      function () {
        return opts.title || "Ma page";
      },
      opts.py ? pyExtra : null
    );
    win.useFiles(pfiles, function (i) {
      pyActive = i;
      ptools.sync(i);
      if (fxm) fxm.refresh();
    });
    win.win.append(ptools.el);
  } else {
    win.useField(ta);
    win.win.append(webTools(ta, function () {
      return opts.title || "Ma page";
    }));
  }
  var mstore = opts.mediaScope ? mediaStore(opts.mediaScope) : null; // the images, videos and sounds of the student
  var dbh = opts.dbScope ? dbHandle(opts.dbScope, opts.workId) : null; // the database of the practical exam
  // Python (practical exam of Programmation): the result is the PyQt5 window and the console, not a page
  var live = opts.py
    ? { wrap: opts.pyPanel.wrap, update: function () {} }
    : liveFrame(
    function () {
      if (!multi) return ta.value;
      return applyMedia(
        assembleWeb(
          pfiles.map(function (f) {
            return { name: f.name, code: f.ta.value };
          })
        ),
        mstore ? mstore.items() : null
      );
    },
    opts.expected || opts.statement ? t("liveMine") : undefined,
    dbh
  );
  var expFrame = opts.expected
    ? liveFrame(function () {
        return opts.expected;
      }, t("liveExpected"))
    : null;
  var x = el("button", "pg-modal-x");
  x.type = "button";
  x.title = t("pgClose");
  x.setAttribute("aria-label", t("pgClose"));
  x.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  if (opts.py && opts.pyPanel.rerun) opts.pyPanel.rerun.addEventListener("click", runPy);
  var side = live.wrap;
  var devSetView = null;
  if (opts.statement || expFrame || opts.sheetsOf) {
    // right side: the exercise (and, as a second tab, the expected page) above, the student's own live result below
    card.classList.add("has-task");
    var task = el("div", "pg-task d-" + (opts.tone || "easy"));
    side = el("div", "pg-side");
    var views = el("div", "pg-views"); // wide screens: exercise | expected page, above the live result
    var views3 = el("div", "pg-views pg-views3"); // phones: exercise | expected page | my live result, in one panel under the code
    var list = [];
    if (opts.statement || opts.sheetsOf) list.push(["task", opts.sheetsOf ? t("ppDevoir") : t("pgTask")]);
    if (opts.sheetsOf) side.classList.add("is-switch"); // the subject and the result take turns on the whole side
    if (expFrame) list.push(["exp", t("liveExpected")]);
    var all = list.concat([["mine", opts.sheetsOf ? t("ppResult") : t("liveMine")]]);
    var btns = [];
    function setView(v) {
      if (v !== "mine") task.setAttribute("data-view", v);
      side.setAttribute("data-pview", v);
      btns.forEach(function (x) {
        x.b.setAttribute("aria-pressed", x.v === v ? "true" : "false");
      });
    }
    function addBtn(bar, v) {
      var b = tabButton(v[0], v[1]);
      b.addEventListener("click", function () {
        setView(v[0]);
      });
      btns.push({ b: b, v: v[0] });
      bar.append(b);
    }
    list.forEach(function (v) {
      addBtn(views, v);
    });
    all.forEach(function (v) {
      addBtn(views3, v);
    });
    task.setAttribute("data-view", list[0][0]);
    task.append(views);
    if (opts.sheetsOf) {
      var tb = el("div", "pg-task-body pp-pages pp-modal-pages");
      fillSheets(opts.sheetsOf, tb, opts.title);
      var fitSheets = function () {
        tb.style.setProperty("--pz", String(Math.round(Math.min(1, Math.max(0.3, (tb.clientWidth - 28) / 680)) * 100) / 100));
      };
      if (window.ResizeObserver) new ResizeObserver(fitSheets).observe(tb);
      window.requestAnimationFrame(fitSheets);
      task.append(tb);
    } else if (opts.statement) {
      var tb = el("div", "pg-task-body");
      tb.append(md(opts.statement, { noRun: true, rich: !!opts.rich, figures: opts.figures }));
      task.append(tb);
    }
    if (expFrame) {
      expFrame.wrap.classList.add("is-expected");
      task.append(expFrame.wrap);
    }
    side.append(views3, task, live.wrap);
    setView(list[0][0]);
    devSetView = setView;
  }
  if (opts.timer) {
    // the exam timer: a red alert while it has not been started (no timer, no correction), then the time left
    var tmr = opts.timer;
    ov.classList.add("has-timebar");
    var bar = el("div", "pg-timebar");
    var paintBar = function () {
      bar.textContent = "";
      var e = tmr.end();
      var left = tmr.left();
      bar.hidden = false;
      ov.classList.add("has-timebar");
      if (tmr.mode && tmr.mode() === "train") {
        // training: no timer. A small chip says so and offers the exam mode
        bar.className = "pg-timebar is-train";
        var tgo = el("button", "pg-timebar-go");
        tgo.type = "button";
        tgo.append(el("span", "", tf("tmToBac", { t: clock(tmr.total) })));
        tgo.addEventListener("click", function () {
          tmr.setMode("bac");
          paintBar();
        });
        bar.append(el("span", "pg-timebar-t", t("tmTrain")), tgo);
        return;
      }
      if (!e) {
        bar.className = "pg-timebar is-warn";
        var go = el("button", "pg-timebar-go");
        go.type = "button";
        go.innerHTML = SW_ICON.play; // static, trusted SVG
        go.append(el("span", "", tf("ppStart", { t: clock(tmr.total) })));
        go.addEventListener("click", function () {
          tmr.set(Date.now() + tmr.total * 1000);
          paintBar();
        });
        var wico = el("span", "pg-timebar-ico");
        wico.innerHTML = SW_ICON.clock; // static, trusted SVG
        var back = el("button", "pg-timebar-go is-ghost");
        back.type = "button";
        back.append(el("span", "", t("tmToTrain")));
        back.addEventListener("click", function () {
          tmr.setMode("train");
          paintBar();
        });
        bar.append(wico, el("span", "pg-timebar-t", t("tmWarn")), go, back);
      } else if (left > 0) {
        // started: it runs in the background, nothing more to show inside the editor
        bar.className = "pg-timebar is-run";
        bar.hidden = true;
        ov.classList.remove("has-timebar");
      } else {
        bar.className = "pg-timebar is-over";
        bar.append(el("span", "pg-timebar-t", t("tmOver")));
      }
    };
    paintBar();
    var tick = window.setInterval(function () {
      if (!document.body.contains(bar)) return window.clearInterval(tick);
      if (tmr.end()) paintBar();
    }, 1000);
    ov.append(bar);
  }
  var prevOverflow = document.body.style.overflow;
  function shut() {
    ov.remove();
    document.body.style.overflow = prevOverflow;
    document.removeEventListener("keydown", onKey);
    if (opts.onClose) opts.onClose(ta.value);
  }
  function onKey(e) {
    if (e.key === "Escape") shut();
  }
  function wire(f) {
    f.ta.addEventListener("input", function () {
      live.update();
      if (opts.onChange) opts.onChange(f.ta.value, f.id); // the id of the file, which does not change when another one is deleted
    });
  }
  pfiles.forEach(wire);
  if (mstore)
    mstore.onChange(function () {
      live.update();
    });
  if (multi && opts.fs) {
    var pm = fsClone(opts.fs);
    var pfileById = function (id) {
      for (var k = 0; k < pfiles.length; k++) if (pfiles[k].id === id) return pfiles[k];
      return null;
    };
    fxm = fileExplorer({
      model: pm,
      lang: ctx && ctx.getLang ? ctx.getLang() : "fr",
      canEdit: opts.canEdit,
      media: mstore,
      onInsert: function (it) {
        var c = win.current();
        if (!c || !c.ta) return;
        c.ta.focus();
        insertSym(c.ta, snippetOf(it)); // the tag of the file, where the caret is
      },
      current: function () {
        var c = win.current();
        return c ? c.id : 0;
      },
      onOpen: function (id) {
        var f = pfileById(id);
        if (f) win.showFile(f);
      },
      icon: function (path) {
        return LANG_ICON[langOfName(path)] || "";
      },
      onChange: function (evt) {
        if (evt.t === "file") {
          var nf = { id: evt.id, name: evt.path, lang: langOfName(evt.path), ta: newField("") };
          wire(nf);
          win.addFile(nf, false);
        } else if (evt.t === "del") {
          evt.ids.forEach(function (id) {
            var f = pfileById(id);
            if (f) win.removeFile(f);
          });
        } else if (evt.t === "ren") {
          pfiles.forEach(function (f) {
            if (!f.id) return;
            for (var k = 0; k < pm.files.length; k++) if (pm.files[k].id === f.id && pm.files[k].path !== f.name) win.renameFile(f, pm.files[k].path);
          });
        }
        live.update();
        if (opts.onStructure) opts.onStructure(evt); // the exercise behind keeps the same files
      },
    });
    fxm.mount(win.win);
    win.bar.append(fxm.button);
  }
  if (dbh) {
    var dbp = dbPanel({ lang: ctx && ctx.getLang ? ctx.getLang() : "fr", getEngine: dbh.get });
    dbp.mount(win.win);
    win.bar.append(dbp.button);
  }
  x.addEventListener("click", shut);
  ov.addEventListener("mousedown", function (e) {
    if (e.target === ov) shut();
  });
  document.addEventListener("keydown", onKey);
  card.append(wrapL, side);
  {
    // phones: one thing at a time (the editor first), and a bar to go from the editor to the subject / the page / the result
    card.classList.add("is-m3");
    var m3 = el("div", "pg-m3");
    var m3b = [];
    var setM = function (v) {
      card.setAttribute("data-mview", v);
      if (v !== "editor" && devSetView) devSetView(v);
      m3b.forEach(function (x) {
        x.b.setAttribute("aria-pressed", x.v === v ? "true" : "false");
      });
    };
    var tabs = devSetView ? [["editor", t("ppEditor")]].concat(all) : [["editor", t("ppEditor")], ["mine", t("liveMine")]];
    tabs.forEach(function (v) {
      var b = tabButton(v[0], v[1]);
      b.addEventListener("click", function () {
        setM(v[0]);
      });
      m3b.push({ b: b, v: v[0] });
      m3.append(b);
    });
    card.prepend(m3);
    setM("editor");
  }
  ov.append(card, x);
  document.body.append(ov);
  document.body.style.overflow = "hidden";
  win.paint();
  ta.focus();
}
var EXPAND_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
function expandButton(onClick) {
  var b = el("button", "pg-copy pg-expand");
  b.type = "button";
  b.innerHTML = EXPAND_ICON; // static, trusted SVG
  b.title = t("expandCode");
  b.setAttribute("aria-label", t("expandCode"));
  b.addEventListener("click", onClick);
  return b;
}
// algorithm / Python code on the whole screen: to read a long code, or to write one comfortably
function openCodeFull(opts) {
  var old = document.querySelector(".pg-modal");
  if (old) old.remove();
  var ov = el("div", "pg-modal is-solo");
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  var card = el("div", "pg-modal-card");
  var win = codeWindow(opts.lang);
  var ta = null;
  var wrapL = el("div", "ex-box");
  if (opts.readOnly) {
    win.showStatic(opts.code || "");
    win.bar.append(copyButton(opts.code || ""));
    wrapL.append(win.win);
  } else {
    ta = el("textarea", "ex-answer");
    ta.value = opts.code || "";
    ta.spellcheck = false;
    ta.setAttribute("dir", "ltr");
    ta.setAttribute("autocapitalize", "off");
    ta.setAttribute("autocorrect", "off");
    ta.maxLength = ANSWER_MAX;
    codeEditor(ta, false, true);
    win.useField(ta);
    var tl = el("div", "ex-tools pg-tools");
    [["←", "symArrow"], ["≠", "symNe"], ["≤", "symLe"], ["≥", "symGe"]].forEach(function (b) {
      var btn = el("button", "ex-tool is-sym", b[0]);
      btn.type = "button";
      btn.title = t(b[1]);
      btn.setAttribute("aria-label", t(b[1]));
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
      });
      btn.addEventListener("click", function () {
        ta.focus();
        editText(ta, b[0]);
      });
      tl.append(btn);
    });
    [["indent", 1], ["outdent", -1]].forEach(function (b) {
      var btn = el("button", "ex-tool is-touch", (b[1] > 0 ? "⇥ " : "⇤ ") + t(b[0]));
      btn.type = "button";
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
      });
      btn.addEventListener("click", function () {
        ta.focus();
        tabAction(ta, b[1]);
      });
      tl.append(btn);
    });
    win.win.append(tl);
    wrapL.append(win.win);
    ta.addEventListener("input", function () {
      if (opts.onChange) opts.onChange(ta.value);
    });
  }
  var x = el("button", "pg-modal-x");
  x.type = "button";
  x.title = t("pgClose");
  x.setAttribute("aria-label", t("pgClose"));
  x.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  var prevOverflow = document.body.style.overflow;
  function shut() {
    ov.remove();
    document.body.style.overflow = prevOverflow;
    document.removeEventListener("keydown", onKey);
    if (opts.onClose) opts.onClose(ta ? ta.value : opts.code);
  }
  function onKey(e) {
    if (e.key === "Escape") shut();
  }
  x.addEventListener("click", shut);
  ov.addEventListener("mousedown", function (e) {
    if (e.target === ov) shut();
  });
  document.addEventListener("keydown", onKey);
  card.append(wrapL);
  ov.append(card, x);
  document.body.append(ov);
  document.body.style.overflow = "hidden";
  if (ta) {
    win.paint();
    ta.focus();
  }
}
// a lesson example: colourful code, its result under it, and a button to edit it and watch the result change
function webExample(code, lang, noRun) {
  if (lang === "htmlview") {
    // result only (the page to reproduce, without its code)
    var only = el("div", "code-one code-web");
    var lfv = liveFrame(function () {
      return code;
    }, t("liveExpected"));
    lfv.wrap.classList.add("is-expected");
    only.append(lfv.wrap);
    return only;
  }
  var box = el("div", "code-one code-web");
  var win = codeWindow(lang);
  win.showStatic(code);
  if (lang === "html" && !noRun) {
    var tryBtn = editorButton();
    tryBtn.addEventListener("click", function () {
      openPlayground({ code: code });
    });
    win.bar.append(tryBtn);
  } else if (noRun) {
    win.bar.append(copyButton(code));
  }
  box.append(win.win);
  return box;
}
// ```svg blocks of a lesson: the drawing is parsed, cleaned (no script, no link, no external url) and shown inline,
// so it follows the site colours (use style="fill:var(--color-primary)" etc.) and the light/dark mode
// ```tableau T N=4 : a horizontal array, like in the Bac papers. One line per field, cells separated by |.
//   several lines : each line is a field of the record (name | value | value ...), one column per record
//   one line only : a simple array (value | value | value ...)
// The indices (from 0) and N are written under / beside the table. N=? keeps the question mark.
function tableauFigure(head, src) {
  var fig = el("figure", "ch-arr");
  var tokens = String(head || "").trim().split(/\s+/).filter(Boolean);
  var name = "T";
  var n = "";
  tokens.forEach(function (t) {
    var m = /^N\s*=\s*(.+)$/i.exec(t);
    if (m) n = m[1];
    else if (t) name = t;
  });
  var rows = String(src || "")
    .split("\n")
    .map(function (l) {
      return l.split("|").map(function (c) {
        return c.trim();
      });
    })
    .filter(function (r) {
      return r.some(function (c) {
        return c;
      });
    });
  if (!rows.length) return fig;
  var record = rows.length > 1;
  var fields = record
    ? rows.map(function (r) {
        return r[0];
      })
    : [];
  var cols = record
    ? Math.max.apply(
        null,
        rows.map(function (r) {
          return r.length - 1;
        })
      )
    : rows[0].length;
  if (!n) n = String(cols);

  var lab = el("div", "ch-arr-lab");
  lab.append(el("span", "ch-arr-chip", name), el("span", "ch-arr-n", "N = " + n));
  var tbl = el("div", "ch-arr-tbl" + (record ? "" : " ch-arr-simple"));
  if (record) {
    var fcol = el("div", "ch-arr-fields");
    fields.forEach(function (f) {
      fcol.append(el("span", "ch-arr-f", f));
    });
    tbl.append(fcol);
  }
  for (var c = 0; c < cols; c++) {
    var cell = el("div", "ch-arr-c");
    var stack = el("div", "ch-arr-stack");
    if (record) {
      rows.forEach(function (r) {
        stack.append(el("span", "ch-arr-v", r[c + 1] || ""));
      });
    } else {
      stack.append(el("span", "ch-arr-v", rows[0][c]));
    }
    cell.append(stack, el("span", "ch-arr-ix", String(c)));
    tbl.append(cell);
  }
  fig.append(lab, tbl);
  return fig;
}

function svgFigure(src) {
  var fig = el("figure", "ch-fig");
  try {
    var doc = new DOMParser().parseFromString(String(src || ""), "image/svg+xml");
    var svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) return fig;
    svg.querySelectorAll("script, foreignObject, iframe, use, image, a, style").forEach(function (n) {
      n.remove();
    });
    svg.querySelectorAll("*").forEach(function (n) {
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        if (/^on/i.test(a.name) || /^(xlink:)?href$/i.test(a.name) || /javascript:|url\(|expression\(/i.test(a.value)) n.removeAttribute(a.name);
      });
    });
    svg.removeAttribute("width");
    svg.removeAttribute("height");
    svg.setAttribute("role", "img");
    fig.append(document.importNode(svg, true));
  } catch (e) {
    /* a broken drawing is simply not shown */
  }
  return fig;
}

var WEB_FENCE = { html: 1, htmlsrc: 1, htmlview: 1, css: 1, js: 1, php: 1, sql: 1 };
function md(text, opts) {
  var prevRich = inlineRich;
  inlineRich = !!(opts && opts.rich);
  try {
    return mdBlocks(text, opts);
  } finally {
    inlineRich = prevRich;
  }
}
function mdBlocks(text, opts) {
  var box = el("div", "ch-content");
  box.setAttribute("lang", "fr");
  box.setAttribute("dir", "ltr");
  var src = String(text || "");
  var segs = [];
  var fence = /```([a-zA-Z]*)[ \t]*([^\n`]*)\n?([\s\S]*?)```/g; // ```php connexion.php : the language, then the name of the file
  var last = 0;
  var f;
  while ((f = fence.exec(src))) {
    if (f.index > last) segs.push({ code: false, v: src.slice(last, f.index) });
    segs.push({ code: true, lang: f[1], name: f[2].trim(), v: f[3].replace(/\n+$/, "") });
    last = fence.lastIndex;
  }
  if (last < src.length) segs.push({ code: false, v: src.slice(last) });

  function words(v) {
    v.split(/\n{2,}/)
      .map(function (p) {
        return p.replace(/^\n+|\n+$/g, "");
      })
      .filter(Boolean)
      .forEach(function (para) {
        if (para.slice(0, 3) === "## ") {
          var h = el("h3", "ch-h");
          inline(h, para.slice(3));
          box.append(h);
        } else if (/^\s*\|.*\|\s*\n\s*\|[\s|:-]+\|\s*(\n|$)/.test(para)) {
          // a markdown table (séries, cours): same parser as the rich text, in a scrolling frame so a wide table never breaks the page
          var wrap = el("div", "ch-table-wrap");
          richWords(para, wrap);
          box.append(wrap);
        } else {
          var p = el("p", "ch-p");
          inline(p, para);
          box.append(p);
        }
      });
  }
  // rich text (the printed subject of a devoir): titles, lists (nested by indentation, with the markers of an exam paper),
  // grey note boxes, tables, indented blocks and figures
  var LI = /^(\s*)(-|▪|✓|❖|[a-z]\)|\d+[).]) (.*)$/;
  function richWords(v, host) {
    var lines = v.replace(/\r/g, "").split("\n");
    var i = 0;
    var isRow = function (l) {
      return /^\s*\|.*\|\s*$/.test(l || "");
    };
    var cellsOf = function (l) {
      return l.trim().replace(/^\||\|$/g, "").split("|").map(function (c) {
        return c.trim();
      });
    };
    var fill = function (td, text) {
      text.split("<br>").forEach(function (part, k) {
        if (k) td.append(document.createElement("br"));
        inline(td, part);
      });
    };
    var para = function (cls) {
      var p = el("p", cls || "ch-p");
      return p;
    };
    while (i < lines.length) {
      var l = lines[i];
      if (!l.trim()) {
        i++;
        continue;
      }
      var m;
      if (/^\s*>/.test(l)) {
        // grey note box (consignes, remarques)
        var inner = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) {
          inner.push(lines[i].replace(/^\s*> ?/, ""));
          i++;
        }
        var note = el("div", "pp-note");
        richWords(inner.join("\n"), note);
        host.append(note);
      } else if ((m = /^\[\[fig:(\w+)(\|right)?\]\]$/.exec(l.trim()))) {
        var fg = opts && opts.figures && opts.figures[m[1]];
        if (fg) {
          var fw = el("div", "pp-fig" + (m[2] ? " is-right" : ""));
          var fr = document.createElement("iframe");
          fr.setAttribute("sandbox", "");
          fr.setAttribute("title", m[1]);
          fr.srcdoc = '<!doctype html><meta charset="utf-8"><body style="margin:0;font:13px/1.3 Times New Roman,serif">' + fg.html;
          fr.style.width = (fg.w || 320) + "px";
          fr.style.height = (fg.h || 200) + "px";
          fr.style.maxWidth = "100%";
          fw.append(fr);
          host.append(fw);
        }
        i++;
      } else if ((m = /^(#{2,3}) (.*)$/.exec(l))) {
        var h = el(m[1].length === 2 ? "h3" : "h4", m[1].length === 2 ? "ch-h" : "ch-h2");
        inline(h, m[2]);
        host.append(h);
        i++;
      } else if (isRow(l) && isRow(lines[i + 1]) && /^[\s|:-]+$/.test(lines[i + 1])) {
        var tb = el("table", "ch-table");
        var aligns = cellsOf(lines[i + 1]).map(function (c) {
          return c.charAt(0) === ":" && c.slice(-1) === ":" ? "center" : "";
        });
        var heads = cellsOf(l);
        // a "double" table (N° | Expression | Résultat | N° | Expression | Résultat): the same columns twice, side by side.
        // Each half is its own table for the answers: the row is named by the first cell OF ITS HALF.
        var half =
          heads.length % 2 === 0 &&
          heads.slice(0, heads.length / 2).join("\u0001") === heads.slice(heads.length / 2).join("\u0001")
            ? heads.length / 2
            : 0;
        if (half) tb.classList.add("is-double");
        var addRow = function (parent, cs, tag) {
          var tr = el("tr");
          cs.forEach(function (c, k) {
            if (c === "=" && tr.lastChild) {
              tr.lastChild.colSpan = (tr.lastChild.colSpan || 1) + 1;
              return;
            }
            var td = el(tag);
            if (aligns[k]) td.style.textAlign = aligns[k];
            fill(td, c);
            if (tag === "td" && c === "" && opts && opts.cells) {
              // an empty cell of a série table is a field to fill in (its value goes into the answer box, see bindCells)
              var inp = el("input", "ch-cell");
              inp.type = "text";
              inp.maxLength = 60;
              inp.spellcheck = false;
              inp.setAttribute("autocomplete", "off");
              inp.setAttribute("autocapitalize", "off");
              var rowKey = half && k >= half ? cs[half] : cs[0];
              var colKey = half ? heads[k % half] : heads[k];
              inp.dataset.row = rowKey;
              inp.dataset.col = colKey || "";
              inp.setAttribute("aria-label", (colKey || "") + " " + rowKey);
              td.append(inp);
            }
            tr.append(td);
          });
          parent.append(tr);
        };
        var thead = el("thead");
        addRow(thead, cellsOf(l), "th");
        var tbody = el("tbody");
        i += 2;
        while (i < lines.length && isRow(lines[i])) {
          addRow(tbody, cellsOf(lines[i]), "td");
          i++;
        }
        tb.append(thead, tbody);
        // size the columns by what they hold: an index column stays narrow, a column to fill in gets a comfortable field, text takes the rest
        var rowsEl = Array.prototype.slice.call(tbody.children);
        var hasFill = false;
        heads.forEach(function (hd, k) {
          var cellsK = rowsEl.map(function (r) {
            return r.children[k];
          });
          if (!cellsK.length || cellsK.some(function (c) { return !c || r_span(c); })) return;
          var txt = cellsK.map(function (c) {
            return c.textContent.trim();
          });
          var cls = "";
          if (opts && opts.cells && cellsK.every(function (c) { return c.querySelector("input.ch-cell"); })) cls = "col-fill";
          else if (/^(n°|n|#|no)$/i.test(hd.trim()) && txt.every(function (x) { return x.length <= 3; })) cls = "col-idx";
          if (!cls) return;
          if (cls === "col-fill") hasFill = true;
          [thead.firstChild.children[k]].concat(cellsK).forEach(function (c) {
            if (c) c.classList.add(cls);
          });
        });
        tb.classList.add("tb-fit"); // every table is as wide as its content (and centred), a fill-in one too
        host.append(tb);
      } else if (LI.test(l)) {
        var stack = [];
        while (i < lines.length && LI.test(lines[i])) {
          var q = LI.exec(lines[i]);
          var ind = q[1].replace(/\t/g, "  ").length;
          var mk = q[2];
          while (stack.length && ind < stack[stack.length - 1].ind) stack.pop();
          var top = stack[stack.length - 1];
          var kindOf = /^[a-z]\)$/.test(mk) ? "alpha" : /^\d/.test(mk) ? "num" : mk;
          if (top && ind === top.ind && kindOf !== top.kind) {
            stack.pop(); // another kind of marker at the same level starts a new list
            top = stack[stack.length - 1];
            var after = true;
          }
          if (!top || ind > top.ind || after) {
            after = false;
            var alpha = /^[a-z]\)$/.test(mk);
            var num = /^\d/.test(mk);
            var lst = el(alpha || num ? "ol" : "ul", "ch-list " + (alpha ? "m-alpha" : num ? "m-num" : mk === "▪" ? "m-sq" : mk === "✓" ? "m-check" : mk === "❖" ? "m-dia" : "m-dot"));
            if (alpha) lst.style.counterReset = "li " + (mk.charCodeAt(0) - 97);
            if (num) lst.style.counterReset = "li " + (parseInt(mk, 10) - 1);
            var parentLi = top && ind > top.ind ? top.list.lastChild : null;
            (parentLi || host).append(lst);
            top = { ind: ind, list: lst, kind: kindOf };
            stack.push(top);
          }
          var li = el("li");
          inline(li, q[3]);
          top.list.append(li);
          i++;
        }
      } else {
        var CTR = /^\[\[center\]\]\s*/; // "[[center]] text" : a centered line
        var centered = CTR.test(l.trim());
        var p = para(centered ? "ch-p is-center" : "ch-p");
        var first = true;
        while (i < lines.length && lines[i].trim() && !/^\s*>/.test(lines[i]) && !/^#{2,3} /.test(lines[i]) && !LI.test(lines[i]) && !(isRow(lines[i]) && isRow(lines[i + 1])) && !/^\[\[fig:/.test(lines[i].trim()) && CTR.test(lines[i].trim()) === centered) {
          if (!first) p.append(document.createElement("br"));
          inline(p, lines[i].trim().replace(CTR, ""));
          first = false;
          i++;
        }
        host.append(p);
      }
    }
  }
  for (var i = 0; i < segs.length; i++) {
    var s = segs[i];
    if (!s.code) {
      if (opts && opts.rich) richWords(s.v, box);
      else words(s.v);
      continue;
    }
    if (s.lang === "indent") {
      // an indented block of the printed subject (the text under a numbered item)
      var indBox = el("div", "pp-indent");
      richWords(s.v, indBox);
      box.append(indBox);
      continue;
    }
    if (s.lang === "viz") continue; // old lessons: the Run button on the code replaces the launcher card
    if (s.lang === "svg") {
      box.append(svgFigure(s.v));
      continue;
    }
    if (s.lang === "tableau") {
      box.append(tableauFigure(s.name, s.v));
      continue;
    }
    if (WEB_FENCE[s.lang]) {
      var wb = webExample(s.v, s.lang, opts && opts.noRun); // a solution is for reading: no editor to open
      if (s.name) wb.prepend(el("span", "code-label", s.name));
      box.append(wb);
      continue;
    }
    var known = s.lang === "algo" || s.lang === "python";
    var j = i + 1;
    if (j < segs.length && !segs[j].code && !segs[j].v.trim()) j++;
    var nx = segs[j];
    if (known && nx && nx.code && (nx.lang === "algo" || nx.lang === "python") && nx.lang !== s.lang) {
      box.append(codePair(s, nx));
      i = j;
    } else if (known) {
      var one = el("div", "code-one");
      one.append(el("span", "code-label", CODE_LABEL[s.lang]), progWindow(s.v, s.lang));
      box.append(one);
    } else {
      box.append(codeBlock(s.v, ""));
    }
  }
  return box;
}

/* ---------------- data ---------------- */
function statusOf(chId) {
  return S.status[chId] || {};
}
function doneCount(ch) {
  var st = statusOf(ch.id);
  var n = Object.keys(st).filter(function (k) {
    return st[k] === "done" || st[k] === "mid" || st[k] === "review"; // Correct, Moyen or Faux: the exercise is finished
  }).length;
  var total = Number(ch.exerciseCount) || 0;
  return total ? Math.min(n, total) : n; // an exercise removed from a chapter must not push the count above the total (7 / 5)
}

/* séries and devoirs shipped with the site (docs/exemples/*): shown when they are not in Firestore yet, so the tabs are never empty */
var LOCAL = {};
async function addLocalExtras(levelId) {
  try {
    var r = await fetch("docs/exemples/index.json", { cache: "no-cache" });
    if (!r.ok) return;
    var files = await r.json();
    var have = {};
    S.extra.forEach(function (c) {
      have[c.id] = true;
    });
    var docs = await Promise.all(
      files.map(function (f) {
        return fetch("docs/exemples/" + f, { cache: "no-cache" })
          .then(function (x) {
            return x.ok ? x.json() : null;
          })
          .catch(function () {
            return null;
          });
      }),
    );
    docs.forEach(function (d) {
      if (!d || !d.chapterId || have[d.chapterId] || d.published === false) return;
      if (d.kind !== "serie" && d.kind !== "devoir") return;
      if (levelId && d.level !== levelId) return;
      var ex = (d.exercises || []).map(function (e, i) {
        return Object.assign({ order: i + 1 }, e);
      });
      LOCAL[d.chapterId] = ex;
      var meta = Object.assign({}, d, { id: d.chapterId, exerciseCount: ex.length });
      if (d.kind === "serie" && !meta.exDiff) {
        meta.exDiff = {};
        ex.forEach(function (e, i) {
          meta.exDiff[e.id || "e" + (i + 1)] = e.difficulty;
        });
      }
      delete meta.exercises;
      S.extra.push(meta);
    });
    S.extra.sort(function (a, b) {
      return (a.order || 0) - (b.order || 0);
    });
  } catch (e) {} // no local examples: nothing to add
}

async function load() {
  var sdk = ctx.sdk;
  var key = ctx.getLevel();
  S.loadedKey = key;
  S.loading = true;
  S.failed = false;
  render();
  try {
    var cons = [sdk.where("published", "==", true)];
    var levelId = LEVEL_ID[key];
    if (levelId) cons.push(sdk.where("level", "==", levelId));
    var q = sdk.query.apply(null, [sdk.collection(ctx.db, "chapters")].concat(cons));
    var snap = await sdk.getDocs(q);
    if (S.loadedKey !== key) return; // the level changed while loading
    var all = snap.docs
      .map(function (d) {
        return Object.assign({ id: d.id }, d.data());
      })
      .sort(function (a, b) {
        return (a.order || 0) - (b.order || 0);
      });
    // séries and devoirs are chapter-like documents, but they don't count in the chapters, the bilan or the home totals
    S.chapters = all.filter(function (c) {
      return c.kind !== "serie" && c.kind !== "devoir";
    });
    S.extra = all.filter(function (c) {
      return c.kind === "serie" || c.kind === "devoir";
    });
    await addLocalExtras(levelId);
    if (S.loadedKey !== key) return;
    var pr = await sdk.getDocs(sdk.collection(ctx.db, "users", ctx.uid, "progress"));
    S.status = {};
    S.dvMeta = {};
    S.dvCloud = {};
    pr.docs.forEach(function (d) {
      if (d.id !== "placement" && d.data().status) S.status[d.id] = d.data().status;
      if (d.data().dvAnsJson) {
        try {
          window.localStorage.setItem("cl.dvAns." + d.id, d.data().dvAnsJson); // the cloud copy wins: same answers on every device
        } catch (e3) {}
      }
      if (d.data().dvMeta) {
        S.dvMeta[d.id] = d.data().dvMeta;
        S.dvCloud[d.id] = true;
      }
    });
    try {
      await workPull(sdk);
    } catch (e4) {
      console.warn("Couldn’t load the saved work:", e4); // rules not published yet: the work stays on this device
    }
  } catch (e) {
    console.warn("Couldn’t load the chapters:", e);
    S.failed = true;
  }
  try {
    // animations stored by the admin join the library (rules not published yet: the built-in ones still work)
    var asnap = await sdk.getDocs(sdk.collection(ctx.db, "animations"));
    registerAnimations(
      asnap.docs.map(function (d) {
        return Object.assign({ id: d.id }, d.data());
      })
    );
  } catch (e) {
    console.warn("Couldn’t load the animations:", e);
  }
  try {
    var nsnap = await sdk.getDocs(sdk.collection(ctx.db, "users", ctx.uid, "notes"));
    S.notes = nsnap.docs
      .map(function (d) {
        return Object.assign({ id: d.id }, d.data());
      })
      .sort(function (a, b) {
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
    S.notesOk = true;
  } catch (e) {
    console.warn("Couldn’t load the notes:", e);
    S.notes = [];
    S.notesOk = false;
  }
  S.loading = false;
  render();
}

/* ---------------- notes ---------------- */
function notesOf(chId) {
  return S.notes.filter(function (n) {
    return n.chapterId === chId;
  });
}
function notesLabel(n) {
  return n === 1 ? t("noteOne") : tf("notesCount", { n: n });
}
function localNoteColors() {
  try {
    return JSON.parse(localStorage.getItem(NOTE_COLOR_KEY) || "{}") || {};
  } catch (e) {
    return {};
  }
}
function rememberNoteColor(id, color) {
  try {
    var m = localNoteColors();
    m[id] = color;
    localStorage.setItem(NOTE_COLOR_KEY, JSON.stringify(m));
  } catch (e) {}
}
function noteColorOf(n, i) {
  var c = n.color || localNoteColors()[n.id];
  return NOTE_COLORS[c] ? c : NOTE_ORDER[i % NOTE_ORDER.length];
}
async function saveNote(chId, id) {
  var sdk = ctx.sdk;
  var color = NOTE_COLORS[noteDraft.color] ? noteDraft.color : NOTE_ORDER[0];
  var data = {
    chapterId: chId,
    title: noteDraft.title.trim().slice(0, NOTE_TITLE_MAX),
    body: noteDraft.body.slice(0, NOTE_BODY_MAX),
    color: color,
    updatedAt: Date.now(),
  };
  var ref = id
    ? sdk.doc(ctx.db, "users", ctx.uid, "notes", id)
    : sdk.doc(sdk.collection(ctx.db, "users", ctx.uid, "notes"));
  try {
    try {
      await sdk.setDoc(ref, data);
    } catch (e1) {
      // the Firestore rules may not know the "color" field yet: save the note without it and keep the colour on this device
      var plain = Object.assign({}, data);
      delete plain.color;
      await sdk.setDoc(ref, plain);
      rememberNoteColor(ref.id, color);
    }
    var saved = Object.assign({ id: ref.id }, data);
    S.notes = [saved].concat(
      S.notes.filter(function (n) {
        return n.id !== ref.id;
      }),
    );
    noteError = "";
    editing = null;
  } catch (e) {
    console.warn("Couldn’t save the note:", e);
    noteError = t("saveFail");
  }
}
async function removeNote(id) {
  try {
    await ctx.sdk.deleteDoc(ctx.sdk.doc(ctx.db, "users", ctx.uid, "notes", id));
    S.notes = S.notes.filter(function (n) {
      return n.id !== id;
    });
    noteError = "";
    editing = null;
  } catch (e) {
    console.warn("Couldn’t delete the note:", e);
    noteError = t("saveFail");
  }
}
function dateLabel(ms) {
  try {
    return new Date(ms).toLocaleDateString(ctx.getLang() === "ar" ? "ar-TN" : "fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  } catch (e) {
    return "";
  }
}

async function loadExercises(chId) {
  var sdk = ctx.sdk;
  S.cur = { id: chId, exercises: null, loading: true, failed: false };
  try {
    if (LOCAL[chId]) {
      S.cur.exercises = LOCAL[chId].map(function (e) {
        var c = Object.assign({}, e);
        delete c.solution;
        delete c.answers;
        return c;
      });
    } else {
    var snap = await sdk.getDocs(sdk.collection(ctx.db, "chapters", chId, "exercises"));
    if (!S.cur || S.cur.id !== chId) return;
    S.cur.exercises = snap.docs
      .map(function (d) {
        return Object.assign({ id: d.id }, d.data());
      })
      .sort(function (a, b) {
        return (a.order || 0) - (b.order || 0);
      });
    }
    // a practical exam (STI): every part is answered in the code editor (files: html, css, js, php, sql)
    var meta0 = S.extra.filter(function (c) {
      return c.id === chId;
    })[0];
    if (meta0 && meta0.session === "pratique" && S.cur.exercises)
      S.cur.exercises.forEach(function (e) {
        if (!e.lang) e.lang = meta0.subject === "prog" ? "python" : "html";
        if (!e.starter) e.starter = "none";
      });
  } catch (e) {
    console.warn("Couldn’t load the exercises:", e);
    if (S.cur && S.cur.id === chId) S.cur.failed = true;
  }
  if (S.cur && S.cur.id === chId && !S.cur.failed) await loadAnswers(chId);
  if (S.cur && S.cur.id === chId && !S.cur.failed && ctx.loadRatings) {
    try {
      var mine = await ctx.loadRatings(chId);
      Object.keys(mine).forEach(function (k) {
        ratings[chId + "/" + k] = mine[k];
      });
    } catch (e) {} // rules not published yet: the buttons still show, a failed send says so
  }
  if (S.cur && S.cur.id === chId) S.cur.loading = false;
  render();
}

/* ---------------- saved answers: users/{uid}/answers/{chapterId} = { items: { exId: { a: { "1": text, ... }, h: hints } } } ---------------- */
async function loadAnswers(chId) {
  if (answersLoaded[chId]) return;
  try {
    var snap = await ctx.sdk.getDoc(ctx.sdk.doc(ctx.db, "users", ctx.uid, "answers", chId));
    var items = snap.exists() ? snap.data().items || {} : {};
    Object.keys(items).forEach(function (exId) {
      var it = items[exId] || {};
      var key = chId + "/" + exId;
      var a = it.a || {};
      Object.keys(a).forEach(function (n) {
        var dk = key + "#" + n;
        if (drafts[dk] === undefined && typeof a[n] === "string") drafts[dk] = a[n]; // what is typed now wins
      });
      if (typeof it.h === "number") hintShown[key] = Math.max(hintShown[key] || 0, it.h);
    });
    answersLoaded[chId] = true;
  } catch (e) {
    console.warn("Couldn’t load the saved answers:", e);
  }
}
function paintSaved(key) {
  var exId = key.slice(key.indexOf("/") + 1);
  var node = document.querySelector("#ex-" + exId + " .ex-saved");
  if (!node) return;
  var st = saveState[key];
  node.textContent = st === "saving" ? t("saving") : st === "saved" ? "✓ " + t("savedAns") : st === "error" ? t("saveAnsFail") : "";
  node.classList.toggle("is-error", st === "error");
}
function queueSave(chId, exId) {
  if (chId === "__preview") return; // the admin preview of the editor never saves
  var key = chId + "/" + exId;
  saveVer[key] = (saveVer[key] || 0) + 1;
  saveState[key] = "saving";
  paintSaved(key);
  clearTimeout(saveTimers[key]);
  saveTimers[key] = setTimeout(function () {
    flushSave(chId, exId);
  }, 1500);
}
async function flushSave(chId, exId) {
  if (chId === "__preview") return;
  var key = chId + "/" + exId;
  clearTimeout(saveTimers[key]);
  saveTimers[key] = null;
  if (saveState[key] !== "saving" && saveState[key] !== "error") return;
  var ver = saveVer[key];
  var a = {};
  var prefix = key + "#";
  Object.keys(drafts).forEach(function (k) {
    if (k.indexOf(prefix) === 0) a[k.slice(prefix.length)] = drafts[k];
  });
  var items = {};
  items[exId] = { a: a, h: hintShown[key] || 0 };
  try {
    await ctx.sdk.setDoc(
      ctx.sdk.doc(ctx.db, "users", ctx.uid, "answers", chId),
      { items: items, updatedAt: ctx.sdk.serverTimestamp() },
      { merge: true },
    );
    if (saveVer[key] === ver) saveState[key] = "saved";
  } catch (e) {
    console.warn("Couldn’t save the answer:", e);
    saveState[key] = "error";
    saveTimers[key] = setTimeout(function () {
      flushSave(chId, exId);
    }, 8000);
  }
  paintSaved(key);
}
window.addEventListener("pagehide", function () {
  Object.keys(saveTimers).forEach(function (key) {
    if (saveTimers[key]) {
      var i = key.indexOf("/");
      flushSave(key.slice(0, i), key.slice(i + 1));
    }
  });
});

var solAnswers = {}; // "chapter/exercise" -> {questionId: right answer} (private, comes with the solution)
async function loadSolution(chId, exId) {
  var key = chId + "/" + exId;
  if (LOCAL[chId]) {
    var le = LOCAL[chId].filter(function (e) {
      return e.id === exId;
    })[0];
    solutions[key] = le ? String(le.solution || "") : "";
    solAnswers[key] = le && le.answers ? le.answers : null;
    return;
  }
  var snap = await ctx.sdk.getDoc(
    ctx.sdk.doc(ctx.db, "chapters", chId, "exercises", exId, "private", "solution"),
  );
  solutions[key] = snap.exists() ? String(snap.data().text || "") : "";
  solAnswers[key] = snap.exists() && snap.data().answers ? snap.data().answers : null;
}

async function setStatus(chId, exId, value, opts) {
  var sdk = ctx.sdk;
  var before = S.status[chId];
  var before_val = before ? before[exId] : undefined;
  var next = {};
  next[exId] = value;
  S.status[chId] = Object.assign({}, before, next);
  try {
    await sdk.setDoc(
      sdk.doc(ctx.db, "users", ctx.uid, "progress", chId),
      { status: S.status[chId], updatedAt: sdk.serverTimestamp() },
      { merge: true },
    );
    rowError[chId + "/" + exId] = "";
    if (!before_val && !(opts && opts.auto) && ctx.onDone) {
      try {
        ctx.onDone(chId, exId); // a finished exercise counts as a study day
      } catch (e2) {}
    }
  } catch (e) {
    console.warn("Couldn’t save the progress:", e);
    S.status[chId] = before;
    rowError[chId + "/" + exId] = t("saveFail");
  }
}

/* ---------------- where the student was ---------------- */
var PLACE_KEY = "cl.place";
var PLACE_TTL = 15 * 60 * 1000; // after a quarter of an hour away, the site starts again on the subjects page
var placeTimer = 0;
var placeHoldY = null; // while the place is being found again, the saved height must not be overwritten by the top of a half-loaded page
function placeSave(top) {
  try {
    var r = readRoute();
    var h = window.location.hash || "";
    var y = top === true ? 0 : placeHoldY !== null ? placeHoldY : Math.round(window.pageYOffset || 0);
    window.localStorage.setItem(PLACE_KEY, JSON.stringify({ h: h, y: y, tab: r.c ? tabs[r.c] || "" : "", ts: Date.now() }));
  } catch (e) {}
}
function placeSaveSoon() {
  clearTimeout(placeTimer);
  placeTimer = setTimeout(function () {
    placeSave();
  }, 400);
}
function resumePlace() {
  var saved = null;
  try {
    saved = JSON.parse(window.localStorage.getItem(PLACE_KEY) || "null");
  } catch (e) {}
  var fresh = saved && typeof saved.ts === "number" && Date.now() - saved.ts < PLACE_TTL;
  var hash = window.location.hash || "";
  if (!fresh) {
    // a long absence: back to the subjects page
    if (hash && window.history && window.history.replaceState) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return;
  }
  if (!hash && /^#(c|s)=/.test(saved.h || "") && window.history && window.history.replaceState) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search + saved.h);
    hash = saved.h;
  }
  if (hash && hash === saved.h) {
    var r = readRoute();
    if (r.c && (saved.tab === "course" || saved.tab === "ex" || saved.tab === "notes")) tabs[r.c] = saved.tab;
    if (saved.y > 40) {
      // the page is not tall enough until the data is there: try for a few seconds
      var tries = 0;
      placeHoldY = saved.y;
      var iv = setInterval(function () {
        tries++;
        var tall = document.documentElement.scrollHeight - window.innerHeight;
        if (!S.loading && tall >= saved.y - 4) {
          clearInterval(iv);
          placeHoldY = null;
          window.scrollTo(0, saved.y);
        } else if (tries > 50) {
          clearInterval(iv);
          placeHoldY = null;
        }
      }, 150);
    }
  }
}

/* ---------------- route: #c=<chapterId> ---------------- */
function readRoute() {
  var h = window.location.hash || "";
  var c = /(?:^|[#&])c=([^&]+)/.exec(h);
  var sub = /(?:^|[#&])s=([^&]+)/.exec(h);
  var v = /(?:^|[#&])v=([^&]+)/.exec(h);
  return { c: c ? decodeURIComponent(c[1]) : "", s: sub ? decodeURIComponent(sub[1]) : "", v: v ? decodeURIComponent(v[1]) : "" };
}
function go(hash) {
  window.location.hash = hash; // fires hashchange, which re-renders
}
function openChapter(id) {
  go("c=" + encodeURIComponent(id));
}
function openSubject(sub, view) {
  go("s=" + encodeURIComponent(sub) + (view ? "&v=" + encodeURIComponent(view) : ""));
}
/* which tab of its subject a chapter-like page belongs to: "" chapters, "series", "devoirs" */
function viewOf(ch) {
  return ch && ch.kind === "serie" ? "series" : ch && ch.kind === "devoir" ? "devoirs" : "";
}
function findChapter(id) {
  return (
    S.chapters.filter(function (c) {
      return c.id === id;
    })[0] ||
    S.extra.filter(function (c) {
      return c.id === id;
    })[0] ||
    null
  );
}
function closeToHome() {
  if (window.history && window.history.replaceState) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    render();
  } else {
    go("");
  }
}

/* ---------------- list ---------------- */
function subjectsPresent() {
  return SUBJECTS.filter(function (s) {
    return S.chapters.some(function (c) {
      return c.subject === s;
    });
  });
}

// the subjects of the student's level are always shown, even when one has no chapter yet
function subjectList() {
  var id = LEVEL_ID[ctx.getLevel()];
  if (SUBJECTS_BY_LEVEL[id]) return SUBJECTS_BY_LEVEL[id];
  // level not set yet: Prog and STI always, plus any other subject that has chapters
  var list = ["prog", "sti"];
  if (subjectsPresent().indexOf("info") >= 0) list.push("info");
  return list;
}

/* A progress bar made of two pills (done / remaining) that meet with round ends, instead of a fill sliding under the track. */
function segBar(bar, pct) {
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  bar.classList.add("seg");
  bar.textContent = "";
  if (pct > 0) {
    var fill = el("i");
    fill.style.width = pct + "%";
    bar.append(fill);
  }
  if (pct < 100) bar.append(el("b", "seg-rest"));
}

/* big flat illustrations of the subject cards (Classek colours) */
var SUBJECT_ART = {
  prog:
    '<svg viewBox="0 0 330 260" fill="none"><rect x="60" y="70" width="270" height="190" rx="22" fill="#fff" stroke="#dbe5f6" stroke-width="2"/><circle cx="86" cy="94" r="6" fill="#0464de"/><circle cx="106" cy="94" r="6" fill="#aee37b"/><circle cx="126" cy="94" r="6" fill="#e64d6b"/><g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="15" fill="#032c7b"><text x="84" y="132" font-weight="700">Pour i de 1 à n</text><text x="104" y="158" fill="#5d6a8c">T[i] ← 0</text><text x="84" y="184" font-weight="700">FinPour</text></g><rect x="84" y="206" width="9" height="18" rx="2" fill="#0464de"/><g transform="translate(40 8) rotate(-7 120 60)"><rect width="150" height="46" rx="16" fill="url(#scg-prog)"/><circle cx="124" cy="23" r="10" fill="#ffffff55"/><path d="M120 23h8m-3-4 4 4-4 4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="20" y="19" width="70" height="8" rx="4" fill="#ffffffcc"/></g><g transform="translate(176 206)"><rect width="30" height="42" rx="7" fill="#032c7b"/><text x="15" y="29" text-anchor="middle" font-weight="700" font-size="20" fill="#fff">5</text><rect x="34" width="30" height="42" rx="7" fill="#aee37b"/><text x="49" y="29" text-anchor="middle" font-weight="700" font-size="20" fill="#01092d">3</text><rect x="68" width="30" height="42" rx="7" fill="#e64d6b"/><text x="83" y="29" text-anchor="middle" font-weight="700" font-size="20" fill="#fff">8</text></g><defs><linearGradient id="scg-prog" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0464de"/><stop offset="1" stop-color="#5aa0f5"/></linearGradient></defs></svg>',
  sti:
    '<svg viewBox="0 0 330 260" fill="none"><rect x="50" y="60" width="280" height="200" rx="22" fill="#fff" stroke="#dbe5f6" stroke-width="2"/><rect x="50" y="60" width="280" height="40" rx="22" fill="#eef3fc"/><rect x="50" y="80" width="280" height="20" fill="#eef3fc"/><circle cx="74" cy="80" r="6" fill="#0464de"/><circle cx="94" cy="80" r="6" fill="#aee37b"/><circle cx="114" cy="80" r="6" fill="#e64d6b"/><rect x="140" y="71" width="150" height="18" rx="9" fill="#fff"/><rect x="72" y="122" width="96" height="40" rx="10" fill="#aee37b"/><rect x="178" y="122" width="130" height="40" rx="10" fill="#dbe9ff"/><rect x="72" y="174" width="236" height="60" rx="12" fill="#0464de"/><text x="190" y="214" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="700" font-size="30" fill="#fff">&lt;/&gt;</text><g transform="translate(26 24) rotate(-6 100 20)"><rect width="150" height="44" rx="15" fill="url(#scg-sti)"/><rect x="20" y="18" width="80" height="8" rx="4" fill="#01092dcc"/></g><path d="M262 178l36 14-15 5-6 15z" fill="#01092d" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><defs><linearGradient id="scg-sti" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#aee37b"/><stop offset="1" stop-color="#d6f5b6"/></linearGradient></defs></svg>',
};
function subjectCard(sub) {
  var chs = S.chapters.filter(function (c) {
    return c.subject === sub;
  });
  var done = 0;
  var total = 0;
  chs.forEach(function (c) {
    done += doneCount(c);
    total += Number(c.exerciseCount) || 0;
  });
  var card = el("button", "subject-card is-" + sub);
  card.type = "button";
  var label =
    chs.length === 1
      ? t("chaptersOne")
      : chs.length
        ? tf("chaptersCount", { n: chs.length })
        : t("soon");
  var go = el("span", "sc-go");
  go.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18 18 6"/><path d="M8.5 6H18v9.5"/></svg>';
  go.setAttribute("aria-hidden", "true");
  card.append(el("b", "sc-title", t("s_" + sub)), el("span", "sc-desc", t("desc_" + sub)), go);
  card.append(el("span", "sc-pill" + (chs.length ? "" : " is-soon"), label));
  var foot = el("span", "sc-foot");
  if (total) {
    var bar = el("span", "domain-bar sc-bar");
    segBar(bar, (done / total) * 100);
    foot.append(bar, el("small", "sc-meta", tf("progress", { done: done, total: total })));
  }
  card.append(foot);
  var art = el("span", "sc-art");
  art.setAttribute("aria-hidden", "true");
  art.innerHTML = SUBJECT_ART[sub] || ""; // static, trusted SVG
  card.append(art);
  card.addEventListener("click", function () {
    // the séries are the guided path (easy to Bac level): they open first when the subject has some; the chapters stay one tab away
    openSubject(sub, extrasOf(sub, "serie").length ? "series" : "");
  });
  return card;
}

/* How much a chapter matters for the exam: core / major / minor.
   The chapter's own `weight` field (set in its json) wins; this table is only the fallback. */
var WEIGHT_DEFAULT = {
  "bac-prog-tableaux": "core",
  "bac-prog-matrices": "core",
  "bac-prog-enregistrements": "core",
  "bac-prog-fichiers-types": "core",
  "bac-prog-fichiers-textes": "core",
  "bac-prog-tris-simples": "major",
  recursivite: "major",
  "bac-prog-iteratif-recursif": "major",
  "bac-prog-suites": "major",
  "bac-prog-python": "major",
  "bac-prog-tri-shell": "minor",
  "bac-prog-pgcd-bases": "minor",
  "bac-prog-approximation": "minor",
  "bac-prog-qt": "minor",
};
function weightOf(ch) {
  var w = String(ch.weight || WEIGHT_DEFAULT[ch.id] || "");
  return w === "core" || w === "major" || w === "minor" ? w : "";
}

/* A chapter is a folder; its notes are the sheets peeking out of it.
   The folder colour tells the state: not started (light blue), in progress (blue), done (green). */
function folderState(done, total) {
  if (total > 0 && done >= total) return "fd-done";
  if (done > 0) return "fd-doing";
  return "fd-idle";
}
var ICON_FOLDER_BOOK =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.4C10.4 5.2 8.3 4.6 5.4 4.6H3.5v13.9h1.9c2.9 0 5 .6 6.6 1.8 1.6-1.2 3.7-1.8 6.6-1.8h1.9V4.6h-1.9c-2.9 0-5 .6-6.6 1.8z"/><path d="M12 6.4v13.9"/></svg>';
/* half-circle progress with round ends, the percentage in the middle */
function halfGauge(pct) {
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  var ns = "http://www.w3.org/2000/svg";
  var wrap = el("span", "fd-gauge");
  var svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 64 38");
  svg.setAttribute("aria-hidden", "true");
  var d = "M7 33 A25 25 0 0 1 57 33";
  // like the half-donut on the teacher page: two arcs with round ends and a small gap, the rest never runs under the colour.
  // A round cap sticks out half the stroke width past each end of its dash, so every dash is shortened by that on both sides.
  var CAP = (4.5 / (Math.PI * 25)) * 100;
  var GAP = 4;
  function arc(cls, from, to) {
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    path.setAttribute("class", cls);
    path.setAttribute("pathLength", "100");
    path.setAttribute("stroke-dasharray", Math.max(to - from - 2 * CAP, 0.01) + " 200");
    path.setAttribute("stroke-dashoffset", String(-(from + CAP)));
    svg.appendChild(path);
  }
  if (pct === 0) arc("fg-rest", 0, 100);
  else if (pct === 100) arc("fg-bar", 0, 100);
  else {
    arc("fg-bar", 0, pct - GAP / 2);
    arc("fg-rest", pct + GAP / 2, 100);
  }
  wrap.appendChild(svg);
  wrap.appendChild(el("b", "fd-gauge-n", pct + "%"));
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", pct + "%");
  return wrap;
}
/* The technology a STI chapter is about (HTML, CSS, JS, SQL, PHP): a coloured tag on the folder, never the colour alone (the folder colour is the state). */
function techOf(ch) {
  if (ch.subject !== "sti") return "";
  var s = (String(ch.id || "") + " " + String(ch.title || "")).toLowerCase();
  if (/php|mysqli/.test(s)) return "PHP";
  if (/sql|base de donn/.test(s)) return "SQL";
  if (/javascript|(^|[^a-z])js([^a-z]|$)/.test(s)) return "JS";
  if (/css/.test(s)) return "CSS";
  if (/html/.test(s)) return "HTML";
  return "";
}
function chapterCard(ch) {
  var total = Number(ch.exerciseCount) || 0;
  var done = doneCount(ch);
  var nNotes = notesOf(ch.id).length;
  var title = ctx.getLang() === "ar" && ch.title_ar ? ch.title_ar : ch.title;
  var soon = total === 0; // listed in the programme, exercises not written yet
  var card = el("button", "folder " + folderState(done, total) + (soon ? " is-soon" : ""));
  card.type = "button";
  card.title = title || "";
  card.disabled = soon;
  card.append(el("span", "fd-tab"));
  var back = el("span", "fd-back");
  var sheets = Math.max(1, Math.min(3, nNotes));
  var recent = notesOf(ch.id); // newest first: the newest note is the sheet on top
  for (var i = 1; i <= sheets; i++) {
    var note = nNotes ? recent[sheets - i] : null;
    var sheet = el("span", "fd-sheet s" + i + (nNotes ? " has-note" : " is-blank"));
    if (note) {
      var st = el("b", "fd-sheet-t", note.title || note.body || t("untitled"));
      st.setAttribute("dir", "auto");
      sheet.append(st);
    }
    back.append(sheet);
  }
  card.append(back);
  var front = el("span", "fd-front");
  var row = el("span", "fd-row");
  var ic = el("span", "fd-ico");
  ic.innerHTML = ICON_FOLDER_BOOK; // static, trusted SVG
  row.append(ic);
  var tech = techOf(ch);
  if (tech) row.append(el("span", "fd-tech is-" + tech.toLowerCase(), tech));
  if (total) row.append(halfGauge((done / total) * 100));
  var fdTitle = el("b", "fd-title", title || "");
  if (title) fdTitle.title = title; // full title on hover / long-press
  front.append(row, fdTitle);
  var meta = soon ? t("soon") : tf("doneOf", { d: done, n: total });
  if (nNotes) meta += " · " + notesLabel(nNotes);
  front.append(el("small", "fd-meta", meta));
  card.append(front);
  card.addEventListener("click", function () {
    openChapter(ch.id);
  });
  return card;
}


/* ---------- chapters as sliders: one row per part of the programme ---------- */
var TILE_ICON = {
  book: '<path d="M12 6.4C10.4 5.2 8.3 4.6 5.4 4.6H3.5v13.9h1.9c2.9 0 5 .6 6.6 1.8 1.6-1.2 3.7-1.8 6.6-1.8h1.9V4.6h-1.9c-2.9 0-5 .6-6.6 1.8z"/><path d="M12 6.4v13.9"/>',
  HTML: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
  CSS: '<path d="M12 3 3 8l9 5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  JS: '<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>',
  PHP: '<rect x="4" y="4" width="16" height="6" rx="2"/><rect x="4" y="14" width="16" height="6" rx="2"/><path d="M8 7h.01M8 17h.01"/>',
  SQL: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  go: '<path d="m9 6 6 6-6 6"/>',
};
function tileSvg(name, size) {
  var span = el("span", "tile-svg");
  span.innerHTML =
    '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
    (TILE_ICON[name] || TILE_ICON.book) +
    "</svg>"; // static, trusted SVG
  return span;
}
/* the short text under the title: written in the admin (desc), otherwise the first sentences of the lesson */
function chapterBlurb(ch) {
  var ar = ctx.getLang() === "ar";
  var own = ar ? ch.desc_ar || "" : ch.desc || "";
  if (own.trim()) return own.trim();
  if (ar) return "";
  var secs = lessonSections(ch.rappel);
  for (var i = 0; i < secs.length; i++) {
    var lines = secs[i].body.split("\n");
    var out = [];
    var fence = false;
    for (var j = 0; j < lines.length; j++) {
      var l = lines[j].trim();
      if (/^```/.test(l)) {
        fence = !fence;
        continue;
      }
      if (fence || !l) {
        if (out.length) break;
        continue;
      }
      if (/^(\||#|>|[-*+]\s|\d+[.)]\s)/.test(l)) {
        if (out.length) break;
        continue;
      }
      out.push(l.replace(/\*\*/g, "").replace(/`/g, ""));
    }
    var txt = out.join(" ").trim();
    if (txt.length > 20) return txt.length > 150 ? txt.slice(0, 147).trimEnd() + "…" : txt;
  }
  return "";
}
function chapterTile(ch) {
  var total = Number(ch.exerciseCount) || 0;
  var done = doneCount(ch);
  var nNotes = notesOf(ch.id).length;
  var title = ctx.getLang() === "ar" && ch.title_ar ? ch.title_ar : ch.title;
  var soon = total === 0;
  var state = total > 0 && done >= total ? "is-done" : done > 0 ? "is-doing" : "is-idle";
  var tile = el("button", "ch-tile " + state + (soon ? " is-soon" : ""));
  tile.type = "button";
  tile.disabled = soon;
  tile.dataset.q = (String(title || "") + " " + String(ch.title || "")).toLowerCase();
  var tech = techOf(ch);
  var ic = el("span", "tile-ic");
  ic.append(tileSvg(tech || "book", 22));
  var h = el("b", "tile-t", title || "");
  h.setAttribute("dir", "auto");
  var blurb = chapterBlurb(ch);
  var foot = el("span", "tile-ft");
  var meta;
  if (soon) meta = el("span", "tile-m", t("soon"));
  else if (state === "is-doing") meta = el("span", "tile-m tile-pill", tf("chDoing", { d: done, n: total }));
  else meta = el("span", "tile-m", tf("chExN", { n: total }) + (nNotes ? " · " + notesLabel(nNotes) : ""));
  var go = el("span", "tile-go");
  go.append(tileSvg(state === "is-done" ? "check" : "go", 18));
  foot.append(meta, go);
  tile.append(ic, h);
  if (blurb) {
    var d = el("span", "tile-d", blurb);
    d.setAttribute("dir", "auto");
    tile.append(d);
  }
  tile.append(foot);
  tile.addEventListener("click", function () {
    openChapter(ch.id);
  });
  return tile;
}
function chapterSlides(host, shown) {
  host.classList.add("is-slides");
  var ar = ctx.getLang() === "ar";
  // groups: by the title of the part (chapters of the same part may not be next to each other in the list)
  var groups = [];
  var byKey = {};
  shown.forEach(function (c) {
    var pt = ar && c.part_title_ar ? c.part_title_ar : c.part_title || "";
    var key = String(pt || "").trim().toLowerCase();
    var g = byKey[key];
    if (!g) {
      g = { title: pt, items: [], node: null };
      byKey[key] = g;
      groups.push(g);
    }
    g.items.push(c);
  });
  var bar = el("div", "sl-bar");
  var search = el("label", "sl-search");
  var sIn = el("input");
  sIn.type = "search";
  sIn.placeholder = t("chSearch");
  sIn.setAttribute("aria-label", t("chSearch"));
  search.insertAdjacentHTML(
    "afterbegin",
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  );
  search.append(sIn);
  var jumps = el("div", "sl-jumps");
  bar.append(search);
  if (groups.length > 1) bar.append(jumps);
  host.append(bar);
  var empty = el("p", "sl-empty", t("chNoMatch"));
  empty.hidden = true;
  var secs = [];
  groups.forEach(function (g, gi) {
    var sec = el("section", "sl-sec");
    var head = el("div", "sl-head");
    var nn = el("span", "sl-n", String(gi + 1));
    var doneN = g.items.filter(function (c) {
      var tot = Number(c.exerciseCount) || 0;
      return tot > 0 && doneCount(c) >= tot;
    }).length;
    var arrows = el("span", "sl-arrows");
    var prev = el("button", "sl-arrow");
    prev.type = "button";
    prev.setAttribute("aria-label", t("chPrev"));
    prev.append(tileSvg("go", 18));
    prev.classList.add("is-prev");
    var next = el("button", "sl-arrow");
    next.type = "button";
    next.setAttribute("aria-label", t("chNext"));
    next.append(tileSvg("go", 18));
    arrows.append(prev, next);
    head.append(nn);
    if (g.title) {
      var tb = el("b", "sl-title", g.title);
      tb.title = g.title;
      head.append(tb);
    }
    head.append(el("small", "sl-count", tf("chGroupCount", { d: doneN, n: g.items.length })), el("span", "sl-line"), arrows);
    var track = el("div", "sl-track");
    g.items.forEach(function (c) {
      track.append(chapterTile(c));
    });
    function sync() {
      var max = track.scrollWidth - track.clientWidth - 2;
      var pos = Math.abs(track.scrollLeft);
      prev.disabled = pos <= 2;
      next.disabled = pos >= max;
      arrows.hidden = max <= 0 && pos <= 2;
    }
    function step(dir) {
      var rtl = getComputedStyle(track).direction === "rtl";
      track.scrollBy({ left: dir * (rtl ? -1 : 1) * Math.max(240, track.clientWidth * 0.85), behavior: "smooth" });
    }
    prev.addEventListener("click", function () {
      step(-1);
    });
    next.addEventListener("click", function () {
      step(1);
    });
    track.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    sec.append(head, track);
    host.append(sec);
    g.node = sec;
    g.sync = sync;
    g.track = track;
    secs.push(g);
    var jb = el("button", "sl-jump");
    jb.type = "button";
    jb.append(el("span", "sl-jn", String(gi + 1)), document.createTextNode(g.title || t("tabChapters")));
    jb.addEventListener("click", function () {
      sec.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    jumps.append(jb);
  });
  host.append(empty);
  // after layout: arrows state, and the chapter in progress of each row is the first card shown
  requestAnimationFrame(function () {
    secs.forEach(function (g) {
      g.sync();
      var cur = g.track.querySelector(".ch-tile.is-doing");
      if (cur && getComputedStyle(g.track).direction !== "rtl") {
        g.track.scrollLeft = Math.max(0, cur.offsetLeft - g.track.offsetLeft - 4);
        g.sync();
      }
    });
  });
  sIn.addEventListener("input", function () {
    var q = sIn.value.trim().toLowerCase();
    var any = false;
    secs.forEach(function (g) {
      var n = 0;
      g.track.querySelectorAll(".ch-tile").forEach(function (tl) {
        var ok = !q || tl.dataset.q.indexOf(q) >= 0;
        tl.hidden = !ok;
        if (ok) n++;
      });
      g.node.hidden = !n;
      if (n) any = true;
      g.track.scrollLeft = 0;
      g.sync();
    });
    empty.hidden = any;
  });
}

/* The back row above the list (only shown inside a subject) */
function setBackRow(host, show) {
  var row = $("sChapterTabs");
  if (!row) {
    row = el("div", "ch-tabs");
    row.id = "sChapterTabs";
    host.parentNode.insertBefore(row, host);
  }
  row.textContent = "";
  row.hidden = !show;
  if (!show) return;
  // breadcrumb: "Matières › Programmation" ("Matières" takes the student back to the subjects)
  var sub = readRoute().s;
  var crumb = el("nav", "sv-crumb");
  crumb.setAttribute("aria-label", t("allSubjects"));
  var home = el("button", "sv-crumb-link", t("subjects"));
  home.type = "button";
  home.setAttribute("aria-label", t("allSubjects"));
  home.addEventListener("click", closeToHome);
  crumb.append(home, el("span", "sv-crumb-sep", ctx.getLang() === "ar" ? "‹" : "›"), el("b", "", sub ? t("s_" + sub) : ""));
  row.append(crumb);
  if (sub === "prog") row.append(algoButton());
  backTargets.list = { label: t("allSubjects"), fn: closeToHome };
  syncBackButton();
}

function message(host, titleKey, textKey, retry) {
  var box = el("div", "student-empty");
  box.append(el("b", "", t(titleKey)));
  if (textKey) box.append(el("span", "", t(textKey)));
  if (retry) {
    var btn = el("button", "pc-btn", t("retry"));
    btn.type = "button";
    btn.addEventListener("click", load);
    box.append(btn);
  }
  host.append(box);
}

/* ---------------- séries and devoirs (tabs inside a subject) ---------------- */

function extrasOf(sub, kind) {
  return S.extra.filter(function (c) {
    return c.subject === sub && c.kind === kind;
  });
}
function exTotal(ch) {
  return Number(ch.exerciseCount) || 0;
}
// a text kept on one line: "…" when it does not fit, and the full text in a small box above it on hover / focus
function clipText(tag, cls, text) {
  var wrap = el("span", "clip-wrap");
  var inner = el(tag, (cls ? cls + " " : "") + "clip-txt", text);
  inner.setAttribute("dir", "auto");
  var tip = el("span", "clip-tip", text);
  tip.setAttribute("role", "tooltip");
  tip.setAttribute("dir", "auto");
  function measure() {
    wrap.classList.toggle("is-clipped", inner.scrollWidth > inner.clientWidth + 1);
  }
  wrap.addEventListener("mouseenter", measure);
  wrap.addEventListener("focusin", measure);
  inner.tabIndex = 0;
  wrap.append(inner, tip);
  return wrap;
}
function titleOf(ch) {
  return ctx.getLang() === "ar" && ch.title_ar ? ch.title_ar : ch.title || "";
}

/* the fixed top of a subject: big title and short intro on the left, the three tabs on the right (same on every tab) */
function svHead(sub, view) {
  var head = el("header", "sv-head");
  var text = el("div", "sv-head-text");
  var h = el("h1", "sv-head-title", t("s_" + sub));
  // each subject can have its own intro (svIntro_<subject>); the generic one is the fallback
  text.append(h, el("p", "sv-head-intro", t("svIntro_" + sub) || t("svIntro")));
  head.append(text, svTabs(sub, view));
  return head;
}

var TAB_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
var TAB_ICON = {
  ch: TAB_SVG + '<path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2z"/><path d="M12 6.5v13"/></svg>',
  se: TAB_SVG + '<path d="M5 20v-4M10 20v-8M15 20V8M20 20V4"/></svg>',
  de: TAB_SVG + '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m9 15 2 2 4-4"/></svg>',
};
/* the three tabs above a subject's content */
function svTabs(sub, view) {
  var row = el("div", "sv-tabs");
  row.setAttribute("role", "tablist");
  [
    ["", "tabChapters", TAB_ICON.ch],
    ["series", "tabSeries", TAB_ICON.se],
    ["devoirs", "tabDevoirs", TAB_ICON.de],
  ].forEach(function (x) {
    var on = x[0] === view;
    var b = el("button", "sv-tab" + (on ? " is-on" : ""));
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", on ? "true" : "false");
    b.append(icon(x[2], "sv-tab-ico"), el("span", "", t(x[1])));
    b.title = t(x[1] + "Hint");
    b.addEventListener("click", function () {
      if (!on) openSubject(sub, x[0]);
    });
    row.append(b);
  });
  return row;
}

/* The number of a série comes from its data: the chapterId "serie-prog-09-enregistrements" is série 9, like its PDF "serie-9-…".
   A série that is not published yet leaves a gap instead of renumbering the next ones. Without it: order 109 -> 9; without that: its rank. */
function serieNo(ch, rank) {
  var m = /^serie-[a-z0-9]+-(\d{1,3})(?:-|$)/i.exec(String(ch.id || ""));
  if (m && Number(m[1]) > 0) return Number(m[1]);
  var o = Math.round(Number(ch.order));
  if (o > 100 && o < 200) return o - 100;
  return rank;
}
/* The printable version of a série: a file of the site (docs/pdf/…), never another address. */
var PDF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6m-3-3 3 3 3-3"/></svg>';
function pdfUrl(ch) {
  var p = typeof ch.pdf === "string" ? ch.pdf.trim() : "";
  if (!/^docs\/pdf\/[A-Za-z0-9_\-\/.]+\.pdf$/.test(p) || p.indexOf("..") >= 0) return "";
  return new URL(p, document.baseURI).href;
}
function pdfLink(ch, cls) {
  var url = pdfUrl(ch);
  if (!url) return null;
  var a = el("a", cls || "sv-pdf");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  a.title = t("svPdfTitle");
  a.setAttribute("aria-label", t("svPdfTitle") + " : " + titleOf(ch));
  var ic = el("span", "sv-pdf-ico");
  ic.innerHTML = PDF_SVG; // static, trusted SVG
  a.append(ic, el("span", "", t("svPdf")));
  return a;
}

/* ---------------- séries: one parcours in the order of the course ---------------- */
/* Every série follows the course (Série 1, 2, 3 …) and climbs from facile to Bac inside itself, like its PDF.
   The difficulty is therefore shown per exercise (a bar on each card, a total per level), not by locking whole levels. */
function exDiffOf(ch) {
  var m = ch && ch.exDiff && typeof ch.exDiff === "object" ? ch.exDiff : null;
  if (!m) return null;
  var out = { easy: 0, medium: 0, bac: 0 };
  Object.keys(m).forEach(function (k) {
    out[m[k] === "bac" || m[k] === "medium" ? m[k] : "easy"]++;
  });
  return out;
}
function serieState(ch) {
  var total = exTotal(ch);
  var done = doneCount(ch);
  return total && done >= total ? "done" : done > 0 ? "prog" : "new";
}
function fmtMinutes(m) {
  m = Math.round(Number(m) || 0);
  if (m < 60) return m + " min";
  var r = m % 60;
  return Math.floor(m / 60) + " h" + (r ? " " + (r < 10 ? "0" : "") + r : "");
}

/* The top of the séries tab: where to continue (the first série not finished, and its next exercise), the exercises done per
   level, and the whole course as a line of numbered circles. Phones keep only the first one: the cards below already tell each state. */
var SV_NS = "http://www.w3.org/2000/svg";
function svgEl(name, attrs) {
  var n = document.createElementNS(SV_NS, name);
  Object.keys(attrs || {}).forEach(function (k) {
    n.setAttribute(k, attrs[k]);
  });
  return n;
}
var SV_FINISHED = { done: 1, mid: 1, review: 1 };
function pad2(n) {
  return (n < 10 ? "0" : "") + n;
}
/* the next exercise of a série: the first one (in the order the série lists them) that is not finished yet */
function nextExercise(ch) {
  var ids = ch.exDiff && typeof ch.exDiff === "object" ? Object.keys(ch.exDiff) : [];
  var st = statusOf(ch.id);
  for (var i = 0; i < ids.length; i++) {
    if (!SV_FINISHED[st[ids[i]]]) {
      var d = ch.exDiff[ids[i]];
      return { id: ids[i], at: i + 1, of: ids.length, diff: d === "bac" || d === "medium" ? d : "easy" };
    }
  }
  return null;
}
function nextCard(list, numbers, curId) {
  var cur = list.filter(function (c) {
    return c.id === curId;
  })[0];
  var card = el("section", "sv-next");
  var started = list.some(function (c) {
    return doneCount(c) > 0;
  });
  if (!cur) {
    card.classList.add("is-all");
    card.append(el("span", "sv-next-k", t("nextBravo")), el("h3", "sv-next-t", t("nextAllDone")), el("p", "sv-next-m", t("nextAllHint")));
    return card;
  }
  var total = exTotal(cur);
  var p = total ? Math.min(100, (doneCount(cur) / total) * 100) : 0;
  card.append(el("span", "sv-next-k", t(started ? "nextKicker" : "nextKickerNew")));
  var row = el("div", "sv-next-row");
  var ring = el("div", "sv-next-ring");
  var svg = svgEl("svg", { viewBox: "0 0 100 100", "aria-hidden": "true" });
  var C = 2 * Math.PI * 42;
  svg.append(
    svgEl("circle", { cx: 50, cy: 50, r: 42, class: "sv-next-track" }),
    svgEl("circle", { cx: 50, cy: 50, r: 42, class: "sv-next-arc", "stroke-dasharray": (C * p) / 100 + " " + C, transform: "rotate(-90 50 50)" })
  );
  ring.append(svg, el("b", "", Math.round(p) + " %"));
  var tx = el("div", "sv-next-tx");
  var h = el("h3", "sv-next-t", tf("serieN", { n: numbers[cur.id] }) + " · " + titleOf(cur));
  h.setAttribute("dir", "auto");
  tx.append(h);
  var nx = nextExercise(cur);
  var bits = [];
  if (nx) {
    bits.push(tf("nextEx", { i: nx.at, n: nx.of }), t("d_" + nx.diff));
    if (cur.minutes && nx.of) bits.push(tf("nextMin", { m: Math.max(1, Math.round(cur.minutes / nx.of)) }));
  } else bits.push(tf("serieMetaNoMin", { n: total }));
  tx.append(el("p", "sv-next-m", bits.join(" · ")));
  row.append(ring, tx);
  var go = el("button", "sv-next-go");
  go.type = "button";
  var lab = el("span", "", t(doneCount(cur) > 0 ? "nextGo" : "nextGoNew"));
  var ic = el("span", "sv-next-arrow");
  ic.innerHTML = ARROW_SVG; // static, trusted SVG
  go.append(lab, ic);
  go.addEventListener("click", function () {
    if (nx) openEx[cur.id] = nx.id; // the viewer opens on that exercise
    openChapter(cur.id);
  });
  card.append(row, go);
  return card;
}
/* "Tes exercices par niveau": a bar per difficulty, over every série that tells its levels */
function levelBars(list) {
  var tot = { easy: 0, medium: 0, bac: 0 };
  var dn = { easy: 0, medium: 0, bac: 0 };
  var any = false;
  list.forEach(function (c) {
    if (!c.exDiff || typeof c.exDiff !== "object") return;
    any = true;
    var st = statusOf(c.id);
    Object.keys(c.exDiff).forEach(function (id) {
      var k = c.exDiff[id] === "bac" || c.exDiff[id] === "medium" ? c.exDiff[id] : "easy";
      tot[k]++;
      if (SV_FINISHED[st[id]]) dn[k]++;
    });
  });
  if (!any) return null;
  var box = el("section", "sv-lvls");
  box.append(el("h3", "sv-lvls-t", t("lvlTitle")));
  ["easy", "medium", "bac"].forEach(function (k) {
    if (!tot[k]) return;
    var r = el("div", "sv-lvl is-" + k);
    var head = el("div", "sv-lvl-h");
    var nm = el("span", "sv-lvl-n");
    nm.append(el("i", ""), document.createTextNode(t("d_" + k)));
    head.append(nm, el("span", "sv-lvl-c", dn[k] + " / " + tot[k]));
    var bar = el("div", "sv-lvl-bar");
    var fill = el("span", "");
    fill.style.width = Math.min(100, (dn[k] / tot[k]) * 100) + "%";
    bar.append(fill);
    r.append(head, bar);
    box.append(r);
  });
  return box;
}
/* "Ton avancement dans le cours": the séries as numbered circles on a gently winding line */
function seriesStrip(list, numbers, curId) {
  var n = list.length;
  var box = el("section", "sv-strip");
  var head = el("div", "sv-strip-h");
  var doneN = list.filter(function (c) {
    return serieState(c) === "done";
  }).length;
  head.append(el("h3", "", t("stripTitle")), el("span", "", tf("stripCount", { d: doneN, n: n })));
  var W = 1000;
  var padX = 56;
  var R = 19;
  var svg = svgEl("svg", { viewBox: "0 0 " + W + " 100", class: "sv-strip-svg", role: "group", "aria-label": t("stripTitle") });
  var pts = list.map(function (c, k) {
    return { x: n > 1 ? padX + (k * (W - 2 * padX)) / (n - 1) : W / 2, y: k % 2 ? 70 : 30 };
  });
  for (var i = 0; i < n - 1; i++) {
    var a = pts[i];
    var b = pts[i + 1];
    var mx = (b.x - a.x) / 2;
    svg.append(
      svgEl("path", {
        d: "M" + a.x + " " + a.y + " C" + (a.x + mx) + " " + a.y + " " + (b.x - mx) + " " + b.y + " " + b.x + " " + b.y,
        class: "sv-strip-seg" + (serieState(list[i]) === "done" ? " is-on" : ""),
      })
    );
  }
  list.forEach(function (c, k) {
    var p = pts[k];
    var st = serieState(c);
    var g = svgEl("g", { class: "sv-sn is-" + st + (c.id === curId ? " is-here" : ""), tabindex: "0", role: "link", "aria-label": tf("serieN", { n: numbers[c.id] }) + " : " + titleOf(c) });
    var tip = svgEl("title", {});
    tip.textContent = tf("serieN", { n: numbers[c.id] }) + " : " + titleOf(c);
    g.append(tip);
    if (c.id === curId) g.append(svgEl("circle", { cx: p.x, cy: p.y, r: R + 6, class: "sv-sn-halo" }));
    g.append(svgEl("circle", { cx: p.x, cy: p.y, r: R, class: "sv-sn-c" }));
    if (st === "done") {
      g.append(svgEl("path", { d: "M" + (p.x - 7) + " " + (p.y + 1) + " l5 5.5 l9 -11", class: "sv-sn-ck", fill: "none" }));
    } else {
      var tx = svgEl("text", { x: p.x, y: p.y + 5, "text-anchor": "middle", class: "sv-sn-t" });
      tx.textContent = pad2(numbers[c.id]);
      g.append(tx);
    }
    var open = function () {
      openChapter(c.id);
    };
    g.addEventListener("click", open);
    g.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
    svg.append(g);
  });
  box.append(head, svg);
  return box;
}

/* A série is a coloured pill like the chapter folders (idle / doing / done): its number where an illustration would be,
   the title and what it covers in the middle, the PDF and a round arrow on the side. The whole pill is the click target. */
var ARROW_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
function serieCard(ch, no, here) {
  var total = exTotal(ch);
  var done = doneCount(ch);
  var p = total ? (done / total) * 100 : 0;
  var st = serieState(ch);
  var card = el("article", "sv-card st-" + st + (here ? " is-here" : ""));
  var num = el("div", "sv-num", pad2(no));
  num.setAttribute("aria-hidden", "true");
  var body = el("div", "sv-body");
  if (st !== "new") body.append(el("span", "sv-st", t(st === "done" ? "svDone" : "stProg")));
  var h = el("h3", "sv-title");
  h.setAttribute("dir", "auto");
  h.append(el("span", "sr-only", tf("serieN", { n: no }) + " : "), document.createTextNode(titleOf(ch)));
  body.append(h);
  var topics = Array.isArray(ch.topics) ? ch.topics : ch.topic ? [ch.topic] : [];
  if (topics.length) body.append(el("p", "sv-sub", topics.slice(0, 3).join(" · ")));
  // how the exercises are spread: facile / moyen / Bac
  var mix = exDiffOf(ch);
  if (mix) {
    var legend = el("div", "sv-mixl");
    [["easy", "mixEasy"], ["medium", "mixMedium"], ["bac", "mixBac"]].forEach(function (x) {
      if (mix[x[0]]) legend.append(el("span", "is-" + x[0], tf(x[1], { n: mix[x[0]] })));
    });
    body.append(legend);
  }
  var foot = el("div", "sv-foot");
  var meta = el("div", "sv-meta");
  meta.append(
    el("span", "", ch.minutes ? tf("serieMeta", { n: total, m: ch.minutes }) : tf("serieMetaNoMin", { n: total })),
    el("span", "", done + " / " + total),
  );
  var pbar = el("span", "domain-bar sv-bar");
  segBar(pbar, p);
  foot.append(meta, pbar);
  body.append(foot);
  var side = el("div", "sv-side");
  var pdf = pdfLink(ch, "sv-pdf");
  if (pdf) side.append(pdf);
  var label = t(st === "done" ? "btnReview" : st === "prog" ? "btnCont" : "btnStart");
  var go = el("button", "sv-go");
  go.type = "button";
  go.title = label;
  go.setAttribute("aria-label", label + " : " + titleOf(ch));
  go.innerHTML = ARROW_SVG; // static, trusted SVG
  go.addEventListener("click", function () {
    openChapter(ch.id);
  });
  side.append(go);
  card.append(num, body, side);
  return card;
}

/* Two séries with the same title (a stale copy left in Firestore): keep the one with the lowest number so the page never shows
   "Les enregistrements" twice or two "09". The ignored ids are logged so the extra documents can be deleted. */
function dropDuplicateSeries(list) {
  var byTitle = {};
  list.forEach(function (c, i) {
    var key = String(titleOf(c) || "").trim().toLowerCase();
    var no = serieNo(c, i + 1);
    if (!key) return;
    if (!byTitle[key] || no < byTitle[key].no) byTitle[key] = { id: c.id, no: no };
  });
  return list.filter(function (c) {
    var key = String(titleOf(c) || "").trim().toLowerCase();
    var keep = !key || byTitle[key].id === c.id;
    if (!keep && window.console) console.warn("Classek: série en double ignorée :", c.id);
    return keep;
  });
}
/* One row of filter chips (like the part chips of the chapters list). groups: [{ items: [[value, label, number?]], get(), set(v) }].
   The first chip, "all", clears every group. */
function chipRow(allLabel, groups, onChange) {
  var row = el("div", "sl-jumps sl-filters");
  var all = el("button", "sl-jump sl-jump-all", allLabel);
  all.type = "button";
  var chips = [];
  all.addEventListener("click", function () {
    groups.forEach(function (g) {
      g.set("all");
    });
    refresh();
    onChange();
  });
  row.append(all);
  groups.forEach(function (g, gi) {
    if (gi > 0 && g.items.length) row.append(el("span", "sl-sep"));
    g.items.forEach(function (it) {
      var b = el("button", "sl-jump");
      b.type = "button";
      if (it[2] !== undefined) b.append(el("span", "sl-jn", String(it[2])));
      else b.classList.add("is-plain");
      b.append(document.createTextNode(it[1]));
      b.addEventListener("click", function () {
        g.set(g.get() === it[0] ? "all" : it[0]); // a second tap clears it
        refresh();
        onChange();
      });
      chips.push([b, g, it[0]]);
      row.append(b);
    });
  });
  function refresh() {
    var any = groups.some(function (g) {
      return g.get() !== "all";
    });
    all.classList.toggle("is-on", !any);
    all.setAttribute("aria-pressed", !any ? "true" : "false");
    chips.forEach(function (c) {
      var on = c[1].get() === c[2];
      c[0].classList.toggle("is-on", on);
      c[0].setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  refresh();
  return row;
}
function searchBox(placeholder, value, onInput) {
  var sw = el("label", "sl-search");
  sw.insertAdjacentHTML(
    "afterbegin",
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>' // static, trusted SVG
  );
  var qin = el("input");
  qin.type = "search";
  qin.value = value;
  qin.placeholder = placeholder;
  qin.setAttribute("aria-label", placeholder);
  qin.autocomplete = "off";
  qin.addEventListener("input", function () {
    onInput(qin.value);
  });
  sw.append(qin);
  return sw;
}

function renderSeries(host, sub) {
  var list = dropDuplicateSeries(extrasOf(sub, "serie"));
  if (!list.length) {
    message(host, "seriesEmptyTitle", "seriesEmptyText", false);
    return;
  }
  var numbers = {};
  list.forEach(function (c, i) {
    numbers[c.id] = serieNo(c, i + 1);
  });
  var cur = list.filter(function (c) {
    return serieState(c) !== "done";
  })[0];
  var curId = cur ? cur.id : "";
  // one box of filters (search, level, progress) instead of the three boxes that used to sit above the list
  var levels = [];
  list.forEach(function (c) {
    var lv = String(Math.round(Number(c.serieLevel) || 0));
    if (lv !== "0" && levels.indexOf(lv) < 0) levels.push(lv);
  });
  levels.sort();
  if (serieLvF !== "all" && levels.indexOf(serieLvF) < 0) serieLvF = "all";
  var bar = el("div", "sl-bar");
  bar.append(
    searchBox(t("svSearch"), serieQ, function (v) {
      serieQ = v;
      apply();
    }),
    chipRow(
      t("svStateAll"),
      [
        {
          items: levels.length > 1 ? levels.map(function (l) { return [l, tf("svLevelN", { n: l }), l]; }) : [],
          get: function () { return serieLvF; },
          set: function (v) { serieLvF = v; },
        },
        {
          items: [["new", t("svStNew")], ["prog", t("svStProg")], ["done", t("svStDone")]],
          get: function () { return serieStF; },
          set: function (v) { serieStF = v; },
        },
      ],
      function () { apply(); }
    )
  );
  host.append(bar);
  var grid = el("div", "sv-grid");
  var none = el("div", "student-empty", t("svNone"));
  function apply() {
    var q = String(serieQ || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    var shown = list.filter(function (c) {
      if (serieLvF !== "all" && String(Math.round(Number(c.serieLevel) || 0)) !== serieLvF) return false;
      if (serieStF !== "all" && serieState(c) !== serieStF) return false;
      if (!q) return true;
      var hay = String(titleOf(c) + " " + (numbers[c.id] || ""))
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return q.split(/\s+/).every(function (w) {
        return hay.indexOf(w) >= 0;
      });
    });
    grid.textContent = "";
    shown.forEach(function (c) {
      grid.append(serieCard(c, numbers[c.id], c.id === curId));
    });
    none.hidden = shown.length > 0;
    grid.hidden = !shown.length;
  }
  host.append(none, grid);
  apply();
}
var serieQ = "";
var serieLvF = "all";
var serieStF = "all";

/* the top of a série: its number, title and intro on the blue banner, then what it holds and where to go next */
/* the exercise the série page shows now (the one the arrows / dots picked; else the one the student has reached) */
function serieSelected(ch) {
  var cur = S.cur;
  if (!cur || cur.id !== ch.id || cur.loading || cur.failed || !cur.exercises || !cur.exercises.length) return null;
  var exs = cur.exercises;
  var i = exs.findIndex(function (e) {
    return e.id === openEx[ch.id];
  });
  if (i < 0) {
    var curId = currentExerciseId(ch);
    i = exs.findIndex(function (e) {
      return e.id === curId;
    });
    if (i < 0) i = exs.length - 1;
  }
  return { ex: exs[i], index: i };
}
/* The big button of the banner: "Commencer" starts the thinking timer of the exercise on screen and becomes that timer;
   pointing at it while it runs turns it into "Pause" (a tap pauses too); paused it says "Reprendre"; when the time is up it
   leads to the solution button. Without a timed exercise it only takes the student to the exercises, as before. */
function heroTimerButton(ch, label) {
  var go = el("button", "sv-hero-go");
  go.type = "button";
  var mode = "";
  var timeEl = null;
  var toExercises = function () {
    if (curTab(ch) !== "ex") pickTab("ex");
    else {
      var d = document.querySelector(".ex-detail");
      if (d) d.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  var part = function (icon, text, cls) {
    var sp = el("span", cls || "tmb-main");
    if (icon) sp.innerHTML = icon; // static, trusted SVG
    var b = el("b", "tmb-t", text);
    sp.append(b);
    return { sp: sp, b: b };
  };
  var paint = function () {
    var sel = serieSelected(ch);
    var i = sel ? thinkInfo(ch, sel.ex) : null;
    var m = !i || !i.timed ? "plain" : i.finished ? "done" : i.running ? "run" : i.paused ? "paused" : "idle";
    if (m === "run" && mode === "run" && timeEl) {
      // a tick: only the numbers move (the button keeps its hover state)
      timeEl.textContent = mmss(i.left);
      go.style.setProperty("--tp", Math.min(100, ((i.need - i.left) / i.need) * 100) + "%");
      go.setAttribute("aria-label", t("thinkPauseTitle") + " · " + mmss(i.left));
      return;
    }
    mode = m;
    timeEl = null;
    go.className = "sv-hero-go is-" + m;
    go.textContent = "";
    go.removeAttribute("aria-label");
    go.title = "";
    if (m === "plain" || m === "idle") {
      go.append(part("", label).sp);
      if (m === "idle") go.title = t("thinkStartTitle");
    } else if (m === "run") {
      var run = part(SW_ICON.clock, mmss(i.left));
      timeEl = run.b;
      var hov = part(SW_ICON.pause, t("thinkPause"), "tmb-hover");
      go.append(run.sp, hov.sp);
      go.title = t("thinkPauseTitle");
      go.setAttribute("aria-label", t("thinkPauseTitle") + " · " + mmss(i.left));
    } else if (m === "paused") {
      go.append(part(SW_ICON.play, t("thinkResume") + " · " + mmss(i.left)).sp);
      go.title = t("thinkResumeTitle");
    } else {
      go.append(part(SW_ICON.check, t("thinkDone")).sp);
      go.title = t("showSolution");
    }
    if (i && i.timed) go.style.setProperty("--tp", Math.min(100, ((i.need - i.left) / i.need) * 100) + "%");
  };
  go.addEventListener("click", function () {
    var sel = serieSelected(ch);
    var i = sel ? thinkInfo(ch, sel.ex) : null;
    if (!i || !i.timed) return toExercises();
    if (i.finished) {
      var sb = document.querySelector(".ex-detail .pc-btn:not(:disabled)");
      return sb ? sb.scrollIntoView({ behavior: "smooth", block: "center" }) : toExercises();
    }
    if (i.running) return thinkPause(i.key);
    var wasIdle = !i.started;
    thinkStart(i.key);
    if (wasIdle || curTab(ch) !== "ex") toExercises(); // the exercise must be on screen: time only counts for the one that is shown
  });
  thinkHero = { el: go, update: paint };
  paint();
  return go;
}
function serieHero(ch, title) {
  var no = serieNo(ch, 0);
  var total = exTotal(ch);
  var done = doneCount(ch);
  var st = serieState(ch);
  var hero = el("header", "sv-hero ch-head");
  if (no) hero.append(el("span", "sv-hero-num", (no < 10 ? "0" : "") + no));
  var tx = el("div", "sv-hero-text");
  tx.append(el("span", "sv-hero-kicker", (no ? tf("serieN", { n: no }) + " · " : "") + t("s_" + ch.subject)));
  var h1 = el("h1", "sv-hero-title", title || "");
  h1.setAttribute("dir", "auto");
  tx.append(h1);
  var intro = ctx.getLang() === "ar" && ch.intro_ar ? ch.intro_ar : ch.intro;
  if (intro) tx.append(el("p", "sv-hero-intro", intro));
  var meta = el("div", "sv-hero-meta");
  if (total) meta.append(el("span", "", tf("serieMetaNoMin", { n: total })));
  if (ch.minutes) meta.append(el("span", "", fmtMinutes(ch.minutes)));
  if (total) meta.append(el("span", "", tf("svFaits", { d: done, n: total })));
  tx.append(meta);
  hero.append(tx);
  var act = el("div", "sv-hero-act");
  var go = heroTimerButton(ch, t(st === "done" ? "btnReview" : st === "prog" ? "btnCont" : "btnStart"));
  act.append(go);
  var pdf = pdfLink(ch, "sv-pdf sv-pdf-hero");
  if (pdf) act.append(pdf);
  hero.append(act);
  return hero;
}

/* one exercise at a time with an arrow on each side (and ← → on the keyboard); an exercise not reached yet stays locked */
function serieViewer(ch, exs, selIdx, curId, det) {
  var st0 = statusOf(ch.id);
  var locked = function () {
    return false; // a série is free: any exercise, in any order
  };
  var goTo = function (k) {
    if (k < 0 || k >= exs.length || locked(k)) return;
    openEx[ch.id] = exs[k].id;
    render();
    window.requestAnimationFrame(function () {
      var box = document.querySelector(".sv-vw");
      if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "start" });
    });
  };
  var arrow = function (dir) {
    var k = selIdx + dir;
    var b = el("button", "sv-vw-arrow " + (dir < 0 ? "sv-vw-prev" : "sv-vw-next"), dir < 0 ? "‹" : "›");
    b.type = "button";
    b.disabled = k < 0 || k >= exs.length || locked(k);
    var name = dir < 0 ? t("exPrev") : t("exNext");
    b.title = name;
    b.setAttribute("aria-label", name);
    b.addEventListener("click", function () {
      goTo(k);
    });
    return b;
  };
  var vw = el("div", "sv-vw");
  var main = el("div", "sv-vw-main");
  var bar = el("div", "sv-vw-bar");
  var nm = function (k) {
    return k >= 0 && k < exs.length ? (k < 9 ? "0" : "") + (k + 1) + " · " + (exs[k].label || "") : "";
  };
  var dots = el("span", "sv-vw-dots");
  exs.forEach(function (e, k) {
    var d = el("button", "sv-vw-dot" + (k === selIdx ? " is-on" : st0[e.id] ? " is-done" : ""));
    d.type = "button";
    d.setAttribute("aria-label", nm(k));
    d.title = nm(k);
    d.addEventListener("click", function () {
      goTo(k);
    });
    dots.append(d);
  });
  var mid = el("div", "sv-vw-mid");
  mid.append(dots, el("span", "sv-vw-count", (selIdx + 1) + " / " + exs.length));
  bar.append(arrow(-1), mid, arrow(1));
  main.append(bar, det);
  vw.append(main);
  return vw;
}
document.addEventListener("keydown", function (e) {
  if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
  var tg = e.target;
  if (tg && tg.closest && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable || tg.closest("[contenteditable], .cm-editor, .CodeMirror"))) return;
  var rtl = !!ctx && ctx.getLang() === "ar";
  var forward = (e.key === "ArrowRight") !== rtl;
  var b = document.querySelector(forward ? ".sv-vw-next:not(:disabled)" : ".sv-vw-prev:not(:disabled)");
  if (b) {
    e.preventDefault();
    b.click();
  }
});

function devoirStatus(ch) {
  var total = exTotal(ch);
  var done = doneCount(ch);
  var p = dvPct(ch);
  return (total && done >= total) || p >= 100 ? "done" : done > 0 || p > 0 ? "prog" : "new";
}

function dvCurIdx(ch, done) {
  var m = dvMetaOf(ch.id);
  if (m && m.frac) {
    var ks = Object.keys(m.frac).filter(function (k) { return m.frac[k] > 0; });
    if (ks.length) return ks.length + (m.frac[m.cur] >= 1 ? 1 : 0);
  }
  return done + 1;
}
function devoirCard(ch) {
  var total = exTotal(ch);
  var done = doneCount(ch);
  var st = devoirStatus(ch);
  var card = el("article", "dv-card st-" + st);
  var top = el("div", "sv-card-top");
  var sess = ch.session === "principale" ? "dvSessMain" : ch.session === "controle" ? "dvSessControl" : "";
  top.append(
    el("span", "dv-session" + (ch.session === "principale" ? " is-main" : ""), sess ? t(sess) : ch.session || ""),
    el("span", "sv-status", t({ done: "dvStDone", prog: "dvStProg", new: "dvStNew" }[st]))
  );
  var h = el("h3", "dv-title", titleOf(ch));
  h.setAttribute("dir", "auto");
  var meta = el("div", "dv-meta");
  if (ch.hours) meta.append(el("span", "", tf("dvMeta", { h: ch.hours })));
  meta.append(el("span", "", tf(ch.session === "pratique" ? "dvExCount" : "dvStCount", { n: total })));
  if (ch.points) meta.append(el("span", "", tf("dvPoints", { n: ch.points })));
  var foot = el("div", "sv-foot");
  var line = el("div", "sv-meta");
  var pctV = dvPct(ch);
  line.append(el("span", "", t("dvProgress")), el("span", "", pctV + " %"));
  var bar = el("span", "domain-bar sv-bar");
  segBar(bar, pctV);
  foot.append(line, bar);
  var btn = el("button", "sv-btn");
  btn.type = "button";
  btn.textContent = t(st === "done" ? "dvBtnReview" : st === "prog" ? "dvBtnCont" : "dvBtnStart");
  btn.addEventListener("click", function () {
    openChapter(ch.id);
  });
  card.append(top, h, meta, foot, btn);
  return card;
}

var devoirFilter = "all"; // "all" | "principale" | "controle" | "pratique"
var devoirYear = "all";
var devoirQ = "";

// a list of the site (the browser's own list cannot be styled): a label, a button, a floating list
var openSel = null;
function siteSelect(label, items, value, onChange) {
  var cur = value;
  var wrap = el("div", "dv-sf");
  var lab = el("span", "dv-sf-l", label);
  var b = el("button", "dv-sel");
  b.type = "button";
  b.setAttribute("aria-haspopup", "listbox");
  b.setAttribute("aria-expanded", "false");
  var tx = el("span", "dv-sel-t");
  var chev = el("span", "dv-sel-c");
  chev.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 9 4-4 4 4M8 15l4 4 4-4"/></svg>'; // static, trusted SVG
  b.append(tx, chev);
  var ul = el("ul", "dv-sl");
  ul.setAttribute("role", "listbox");
  ul.hidden = true;
  var opts = items.map(function (it, i) {
    var li = el("li", "dv-sl-o", it[1]);
    li.setAttribute("role", "option");
    li.addEventListener("pointerdown", function (e) {
      e.preventDefault();
    });
    li.addEventListener("click", function () {
      pick(i);
    });
    ul.append(li);
    return li;
  });
  var act = -1;
  function paint() {
    var i = items.findIndex(function (x) {
      return x[0] === cur;
    });
    tx.textContent = i >= 0 ? items[i][1] : "";
    opts.forEach(function (o, k) {
      o.setAttribute("aria-selected", k === i ? "true" : "false");
      o.classList.toggle("is-act", k === act);
    });
  }
  function pick(i) {
    cur = items[i][0];
    paint();
    close();
    b.focus();
    onChange(cur);
  }
  function onDoc(e) {
    if (!wrap.contains(e.target) && !ul.contains(e.target)) close();
  }
  function onScroll(e) {
    if (!ul.contains(e.target)) close();
  }
  function open() {
    if (openSel) openSel();
    document.body.append(ul);
    ul.hidden = false;
    b.setAttribute("aria-expanded", "true");
    var r = b.getBoundingClientRect();
    ul.style.minWidth = r.width + "px";
    var below = window.innerHeight - r.bottom;
    var maxH = Math.max(120, Math.min(280, Math.max(below, r.top) - 12));
    ul.style.maxHeight = maxH + "px";
    ul.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 8 - r.width)) + "px";
    if (below >= Math.min(maxH, 180) || below >= r.top) {
      ul.style.top = r.bottom + 6 + "px";
      ul.style.bottom = "auto";
    } else {
      ul.style.bottom = window.innerHeight - r.top + 6 + "px";
      ul.style.top = "auto";
    }
    act = items.findIndex(function (x) {
      return x[0] === cur;
    });
    paint();
    openSel = close;
    document.addEventListener("pointerdown", onDoc, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
  }
  function close() {
    if (ul.hidden) return;
    ul.hidden = true;
    b.setAttribute("aria-expanded", "false");
    ul.remove();
    if (openSel === close) openSel = null;
    document.removeEventListener("pointerdown", onDoc, true);
    window.removeEventListener("scroll", onScroll, true);
    window.removeEventListener("resize", close);
  }
  b.addEventListener("click", function () {
    if (ul.hidden) open();
    else close();
  });
  b.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !ul.hidden) {
      e.stopPropagation();
      close();
      return;
    }
    var k = e.key;
    if (k !== "ArrowDown" && k !== "ArrowUp" && k !== "Enter" && k !== " ") return;
    e.preventDefault();
    if (ul.hidden) return open();
    if (k === "Enter" || k === " ") return act >= 0 ? pick(act) : close();
    act = Math.max(0, Math.min(items.length - 1, act + (k === "ArrowDown" ? 1 : -1)));
    paint();
    opts[act].scrollIntoView({ block: "nearest" });
  });
  wrap.append(lab, b);
  paint();
  return wrap;
}

function renderDevoirs(host, sub) {
  var list = extrasOf(sub, "devoir");
  if (!list.length) {
    message(host, "devoirsEmptyTitle", "devoirsEmptyText", false);
    return;
  }
  // "resume" card: the first devoir the student started and has not finished
  var started = list.filter(function (c) {
    return devoirStatus(c) === "prog";
  })[0];
  if (started) {
    var hero = el("section", "dv-hero");
    var left = el("div", "dv-hero-text");
    left.append(el("span", "dv-hero-cap", t("dvResume")), el("h3", "", titleOf(started)));
    var chips = el("div", "sv-chips");
    var total = exTotal(started);
    var done = doneCount(started);
    chips.append(el("span", "dv-hero-chip", tf("dvResumeLine", { i: Math.min(dvCurIdx(started, done), total), n: total })));
    left.append(chips);
    var go1 = el("button", "dv-hero-btn", t("dvBtnCont"));
    go1.type = "button";
    go1.addEventListener("click", function () {
      openChapter(started.id);
    });
    var mark = el("img", "rs-mark");
    mark.src = "Images/logo-icon.svg"; // the same big faded logo as the home "resume" box
    mark.alt = "";
    hero.append(mark, left, go1);
    host.append(hero);
  }


  // filters: the same four everywhere, in every subject
  var kindOf = function (c) {
    return c.session === "principale" ? "principale" : c.session === "controle" ? "controle" : c.session === "pratique" ? "pratique" : "other";
  };
  var yearOf = function (c) {
    return String(c.year || (/\b(20\d\d)\b/.exec((c.sheetHeader || "") + " " + titleOf(c)) || [])[1] || "");
  };
  var years = [];
  list.forEach(function (c) {
    var y = yearOf(c);
    if (y && years.indexOf(y) < 0) years.push(y);
  });
  years.sort().reverse();
  if (devoirYear !== "all" && years.indexOf(devoirYear) < 0) devoirYear = "all";
  var norm = function (x) {
    return String(x || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  };
  var kindName = { principale: "dvMain", controle: "dvControl", pratique: "dvPrat" };

  // search bar + one row of chips (kind of exam, year)
  var bar = el("div", "sl-bar");
  bar.append(
    searchBox(t("dvSearch"), devoirQ, function (v) {
      devoirQ = v;
      apply();
    }),
    chipRow(
      t("dvKindAll"),
      [
        {
          items: ["principale", "controle", "pratique"]
            .filter(function (k) { return list.some(function (c) { return kindOf(c) === k; }); })
            .map(function (k) { return [k, t(kindName[k])]; }),
          get: function () { return devoirFilter; },
          set: function (v) { devoirFilter = v; },
        },
        // the years are many: a drop-down list suits them better than chips
        { items: [], get: function () { return devoirYear; }, set: function (v) { devoirYear = v; } },
      ],
      function () {
        apply();
        if (ySel && ySel.isConnected) {
          var fresh = mkYear(); // "Toutes" cleared the year: show it
          ySel.replaceWith(fresh);
          ySel = fresh;
        }
      }
    )
  );
  var mkYear = function () {
    return siteSelect(
      t("dvYear"),
      [["all", t("dvYearAll")]].concat(
        years.map(function (y) {
          return [y, y];
        })
      ),
      devoirYear,
      function (v) {
        devoirYear = v;
        apply();
      }
    );
  };
  var ySel = years.length > 0 ? mkYear() : null;
  if (ySel) bar.append(ySel);
  host.append(bar);

  var grid = el("div", "sv-grid");
  var none = el("div", "student-empty", t("dvNone"));
  function apply() {
    var q = norm(devoirQ).trim();
    var shown = list.filter(function (c) {
      if (devoirFilter !== "all" && kindOf(c) !== devoirFilter) return false;
      if (devoirYear !== "all" && yearOf(c) !== devoirYear) return false;
      if (!q) return true;
      var hay = norm(titleOf(c) + " " + yearOf(c) + " " + (kindName[kindOf(c)] ? t(kindName[kindOf(c)]) : "") + " " + t("s_" + c.subject));
      return q.split(/\s+/).every(function (w) {
        return hay.indexOf(w) >= 0;
      });
    });
    grid.textContent = "";
    shown.forEach(function (c) {
      grid.append(devoirCard(c));
    });
    none.hidden = shown.length > 0;
    grid.hidden = !shown.length;
  }
  host.append(none, grid);
  apply();
}

/* while the data comes: grey shapes shaped like what will be there, with a very light moving shine */
function skeleton(kind) {
  var box = el("div", "sk sk-" + kind);
  box.setAttribute("role", "status");
  box.setAttribute("aria-busy", "true");
  box.setAttribute("aria-label", t("loading"));
  var bar = function (w, cls) {
    var b = el("span", "sk-bar" + (cls ? " " + cls : ""));
    b.style.width = w;
    return b;
  };
  if (kind === "cards") {
    for (var i = 0; i < 3; i++) {
      var c = el("div", "sk-card");
      c.append(bar("42px", "sk-dot"), bar("60%"), bar("85%", "sk-thin"), bar("45%", "sk-thin"));
      box.append(c);
    }
  } else if (kind === "grid") {
    for (var j = 0; j < 6; j++) {
      var g = el("div", "sk-card");
      g.append(bar("30%", "sk-thin"), bar("80%"), bar("55%", "sk-thin"), bar("100%", "sk-btn"));
      box.append(g);
    }
  } else if (kind === "line") {
    box.append(bar("38%", "sk-thin"), bar("70%"));
  } else {
    [["88%"], ["72%"], ["54%"]].forEach(function (w) {
      var row = el("div", "sk-row");
      row.append(bar("10px", "sk-dot"), bar(w[0]));
      box.append(row);
    });
  }
  return box;
}

function renderList(host, route) {
  host.textContent = "";
  host.classList.remove("is-subjects", "is-sv", "is-slides");
  var title = $("sChaptersTitle");
  if (title) title.hidden = false;
  if (S.loading || !ctx.ready()) {
    setBackRow(host, false);
    host.append(skeleton(route.s ? "grid" : "cards"));
    return;
  }
  if (S.failed) {
    setBackRow(host, false);
    message(host, "loadFail", "", true);
    return;
  }
  var list = subjectList();
  var single = list.length === 1;
  var sub = single ? list[0] : list.indexOf(route.s) >= 0 ? route.s : "";

  if (!sub) {
    // home: the subjects of the level
    setBackRow(host, false);
    if (title) {
      title.hidden = false;
      title.textContent = t("subjects");
    }
    host.classList.add("is-subjects");
    list.forEach(function (x) {
      host.append(subjectCard(x));
    });
    return;
  }

  // inside a subject: its chapters
  setBackRow(host, !single);
  if (title) title.textContent = t("s_" + sub);
  var view = route.v === "series" || route.v === "devoirs" ? route.v : "";
  host.classList.toggle("is-sv", !!view);
  if (title) title.hidden = true; // the subject has its own big title just below
  host.append(svHead(sub, view));
  if (view === "series") {
    renderSeries(host, sub);
    return;
  }
  if (view === "devoirs") {
    renderDevoirs(host, sub);
    return;
  }
  var shown = S.chapters.filter(function (c) {
    return c.subject === sub;
  });
  if (!shown.length) {
    message(host, "emptyTitle", "emptyText", false);
    return;
  }
  chapterSlides(host, shown);
}

/* ---------------- chapter page ---------------- */
function icon(svg, cls) {
  var span = el("span", cls || "ch-ico-sm");
  span.innerHTML = svg; // static, trusted SVG
  return span;
}

var ICON_WARN_PIN =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><path d="M12 5.5v8"/><path d="M12 18.5h.01"/></svg>';
var ICON_X_PIN =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 7 10 10M17 7 7 17"/></svg>';
var ICON_CHECK_PIN =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
var ICON_MID_PIN =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 12h12"/></svg>';
var ICON_REVIEW_PIN =
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/></svg>';

// first line of the statement in plain text, for the one-line preview of a closed exercise on phones
function previewOf(text) {
  var lines = String(text || "").split("\n");
  var inFence = false;
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (/^```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence || !line) continue;
    line = line.replace(/\*\*/g, "").replace(/`/g, "");
    return line.length > 110 ? line.slice(0, 107).trimEnd() + "…" : line;
  }
  return "";
}

// an exercise has hints[] (1 to 3 by habit: easy 1, medium 2, bac 3); the old single `hint` still works
function hintsOf(ex) {
  var list = Array.isArray(ex.hints) ? ex.hints : ex.hint ? [ex.hint] : [];
  return list.filter(function (h) {
    return typeof h === "string" && h.trim();
  });
}

// the lesson is split on its "## " headings (outside code fences) so it can be read one section at a time
function lessonSections(text) {
  var out = [];
  var cur = null;
  var inFence = false;
  String(text || "")
    .split("\n")
    .forEach(function (line) {
      if (/^```/.test(line)) inFence = !inFence;
      if (!inFence && line.slice(0, 3) === "## ") {
        cur = { title: line.slice(3).trim(), lines: [] };
        out.push(cur);
        return;
      }
      if (!cur) {
        cur = { title: "", lines: [] };
        out.push(cur);
      }
      cur.lines.push(line);
    });
  return out
    .map(function (s) {
      return { title: s.title, body: s.lines.join("\n").trim() };
    })
    .filter(function (s) {
      return s.title || s.body;
    });
}

// "À retenir : …" written inside a section of the lesson: it is shown under the section title (also when the
// section is closed) and removed from the body. Accepted: "À retenir : …", "**À retenir :** …", "> À retenir : …"
var KEEP_RE = /^\s*(?:>\s*)?(?:\*\*)?\s*[ÀA]\s+retenir\s*(?:\*\*)?\s*:\s*(?:\*\*)?\s*(\S.*?)\s*$/i;
function splitKeep(body) {
  var lines = String(body || "").split("\n");
  var inFence = false;
  for (var i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    var m = KEEP_RE.exec(lines[i]);
    if (m) {
      lines.splice(i, 1);
      return { keep: m[1].replace(/\*\*\s*$/, "").trim(), rest: lines.join("\n").trim() };
    }
  }
  return { keep: "", rest: String(body || "") };
}
// no "À retenir" written: the first sentence of the section, only if the section starts with a plain sentence
function autoKeep(body) {
  var lines = String(body || "").split("\n");
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;
    if (/^(```|[-*+]\s|\d+[.)]\s|\||#|>)/.test(line) || /:$/.test(line)) return "";
    line = line.replace(/\*\*/g, "").replace(/`/g, "");
    var cut = /^(.{25,}?[.!?])\s/.exec(line);
    var sentence = cut ? cut[1] : line;
    return sentence.length > 110 ? sentence.slice(0, 107).trimEnd() + "…" : sentence;
  }
  return "";
}

// closed by default: the student opens the lesson (and then each section) only if they want it
/* ---- lesson cards: a coloured tab (the kind of section), an icon, the "À retenir" line and small chips ----
   The kind comes from the title ("Idée", "Méthode", "Erreurs fréquentes"…), or from a tag at the end of it:
   "## Mon titre {warn}"  (idea | method | algo | code | warn | note). */
var LC_SVG = function (d) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
};
var LC_ICONS = {
  idea: LC_SVG('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
  method: LC_SVG('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>'),
  algo: LC_SVG('<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>'),
  code: LC_SVG('<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>'),
  warn: LC_SVG('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>'),
  note: LC_SVG('<path d="M12 6.4C10.4 5.2 8.3 4.6 5.4 4.6H3.5v13.9h1.9c2.9 0 5 .6 6.6 1.8 1.6-1.2 3.7-1.8 6.6-1.8h1.9V4.6h-1.9c-2.9 0-5 .6-6.6 1.8z"/><path d="M12 6.4v13.9"/>'),
};
var LC_CLOCK = LC_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
var LC_LABEL = { idea: "lcIdea", method: "lcMethod", algo: "lcAlgo", code: "lcCode", warn: "lcWarn", note: "lcNote" };
var LC_LANG = { python: "Python", html: "HTML", htmlsrc: "HTML", htmlview: "HTML", css: "CSS", js: "JavaScript", php: "PHP", sql: "SQL", svg: "SVG" };
var LC_RULES = [
  ["warn", /erreur|piege|attention|danger|faute|a eviter|confusion/],
  ["method", /methode|etape|demarche|procedure|astuce|conseil/],
  ["code", /ecriture|syntaxe|python|\bcode\b|exemple|construire|declarer|creer|ecrire|instruction/],
  ["algo", /parcour|boucle|compteur|remettre|diagonale|voisin|tri\b|tris\b|recherche|algorithme|recurs|iterat/],
  ["idea", /idee|principe|definition|rappel|notion|objectif|introduction|role\b|c.est quoi/],
];
function lessonKind(title, body) {
  var m = /\s*\{(idea|method|algo|code|warn|note)\}\s*$/i.exec(title);
  if (m) return { kind: m[1].toLowerCase(), title: title.slice(0, m.index).trim() };
  var norm = String(title || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  for (var i = 0; i < LC_RULES.length; i++) if (LC_RULES[i][1].test(norm)) return { kind: LC_RULES[i][0], title: title };
  // the title says nothing: a section with real code in it (html, css, js, php, sql, python) is a "Code" section
  var fence = /```(python|html|htmlsrc|htmlview|css|js|php|sql)\b/i.exec(body || "");
  if (fence) return { kind: "code", title: title };
  return { kind: "note", title: title };
}
function lessonChips(body) {
  var chips = el("span", "lc-chips");
  var words = String(body || "").replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
  var mins = Math.max(1, Math.round(words / 110));
  if (mins >= 2) {
    // estimated reading time (about 110 words a minute): only shown for a longer section, "1 min" says nothing
    var c1 = el("span", "lc-chip");
    c1.append(icon(LC_CLOCK, "lc-chip-ico"), document.createTextNode(tf("lcMin", { n: mins })));
    chips.append(c1);
  }
  var fence = /```([a-zA-Z]*)/.exec(body || "");
  if (fence && (fence[1] || "").toLowerCase() !== "svg") { // an SVG is a drawing, not code to learn: no chip
    var c2 = el("span", "lc-chip is-lang");
    c2.append(icon(LC_ICONS.code, "lc-chip-ico"), document.createTextNode(LC_LANG[(fence[1] || "").toLowerCase()] || t("lcCode")));
    chips.append(c2);
  }
  return chips.childNodes.length ? chips : null;
}

function lessonBlock(ch, always) {
  // always: the Course tab of the chapter page, where the lesson is simply open (no "open" button)
  var sections = lessonSections(ch.rappel);
  var open = always || !!lessonOpen[ch.id];
  var block = el("section", "ch-block ch-rappel" + (open ? " is-open" : ""));
  var panelR = el("div", "ch-panel");
  var head = el("div", "lesson-head");
  var titles = el("div", "lesson-title");
  titles.append(el("span", "test-chip", t("lesson")));
  var named = sections.filter(function (s) {
    return s.title;
  }).length;
  if (named > 1) titles.append(el("small", "ch-meta", tf("lessonSections", { n: named })));
  var toggle = el("button", "pc-btn lesson-toggle" + (open ? " is-ghost" : ""), open ? t("lessonClose") : t("lessonOpen"));
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", open ? "true" : "false");
  toggle.addEventListener("click", function () {
    lessonOpen[ch.id] = !open;
    render();
  });
  head.append(titles);
  if (!always) head.append(toggle);
  panelR.append(head);
  if (open) {
    var body = el("div", "lesson-body");
    var firstNamed = -1;
    sections.forEach(function (s, i) {
      if (firstNamed < 0 && s.title) firstNamed = i;
    });
    sections.forEach(function (s, i) {
      if (!s.title) {
        body.append(md(s.body));
        return;
      }
      var k = ch.id + "#" + i;
      var kd = lessonKind(s.title, s.body);
      var d = el("details", "lesson-card lk-" + kd.kind);
      d.setAttribute("lang", "fr");
      d.setAttribute("dir", "ltr");
      d.open = sectionOpen[k] !== undefined ? !!sectionOpen[k] : false; // every section starts closed: the student opens the one they want
      d.classList.toggle("is-wide", d.open); // an open card takes the whole row; closed ones sit side by side
      var kp = splitKeep(s.body);
      var sum = el("summary", "");
      var tag = el("span", "lc-tag");
      tag.append(icon(LC_ICONS[kd.kind], "lc-tag-ico"), el("span", "", t(LC_LABEL[kd.kind])));
      tag.lastChild.setAttribute("lang", ctx.getLang());
      tag.lastChild.setAttribute("dir", "auto");
      var no = el("span", "lc-no");
      no.innerHTML = LC_ICONS[kd.kind]; // static, trusted SVG
      sum.append(tag, no, el("span", "lesson-sec-t", kd.title));
      if (kp.keep) {
        var kk = el("small", "lc-keep");
        inline(kk, kp.keep);
        sum.append(kk);
      } else {
        var auto = autoKeep(s.body);
        if (auto) sum.append(el("small", "lc-keep is-auto", auto));
      }
      var chipsRow = lessonChips(s.body);
      if (chipsRow) sum.append(chipsRow);
      d.append(sum, md(kp.rest));
      d.addEventListener("toggle", function () {
        sectionOpen[k] = d.open;
        d.classList.toggle("is-wide", d.open);
        if (!d.open) return;
        // one section at a time: opening this one closes the others
        body.querySelectorAll("details.lesson-card[open]").forEach(function (o) {
          if (o !== d) o.open = false;
        });
        // closing a section above can push this one off screen: bring it back to the top
        requestAnimationFrame(function () {
          if (d.getBoundingClientRect().top < 70) d.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
      body.append(d);
    });
    panelR.append(body);
  }
  block.append(el("span", "ch-tape"), panelR);
  return block;
}

// the ribbon between two cards (same thick, round-ended green line as the welcome page); it runs
// behind the cards, so each card looks like a piece laid on top of it. Paler until the card above is done
function exPath(index, prevDone) {
  var p = el("div", "ex-path " + (index % 2 ? "is-a" : "is-b") + (prevDone ? " is-done" : ""));
  p.setAttribute("aria-hidden", "true");
  p.innerHTML =
    '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0 C0 85, 100 15, 100 100"/></svg>';
  return p;
}

/* ---------------- statement: "intro, then 1) 2) 3)" -> one answer box per question ---------------- */
function r_span(c) {
  return (c.colSpan || 1) > 1;
}
function splitQuestions(text) {
  var lines = String(text || "").split("\n");
  var inFence = false;
  var intro = [];
  var qs = [];
  var cur = null;
  lines.forEach(function (line) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    var m = !inFence ? /^\s*(?:\*\*)?(\d+)\)(?:\*\*)?\s+(.*)$/.exec(line) : null;
    if (m && Number(m[1]) === qs.length + 1) {
      cur = { n: qs.length + 1, lines: [m[2]] };
      qs.push(cur);
      return;
    }
    (cur ? cur.lines : intro).push(line);
  });
  if (qs.length < 2) return null;
  return {
    intro: intro.join("\n").trim(),
    questions: qs.map(function (q) {
      return { n: q.n, text: q.lines.join("\n").trim() };
    }),
  };
}

/* ---------------- code-friendly textarea: Tab indents, Enter keeps the indentation ---------------- */
var INDENT = "    ";
var OPENER = /(:|\b(alors|sinon|faire|début|debut|répéter|repeter))\s*$/i; // a line ending like this opens a block
function lineStartOf(v, pos) {
  return v.lastIndexOf("\n", pos - 1) + 1;
}
function editText(ta, text) {
  // goes through the browser's editing command so Ctrl+Z still works; falls back to setRangeText
  ta.focus();
  var ok = false;
  try {
    ok = document.execCommand("insertText", false, text);
  } catch (e) {}
  if (!ok) {
    ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }
}
function ind(ta) {
  return ta.dataset.web ? "  " : INDENT; // web code: two spaces, like most editors
}
function shiftLines(ta, dir) {
  var v = ta.value;
  var s = ta.selectionStart;
  var e = ta.selectionEnd;
  var from = lineStartOf(v, s);
  var end = e > s && v.charAt(e - 1) === "\n" ? e - 1 : e;
  var to = v.indexOf("\n", end);
  if (to < 0) to = v.length;
  var lines = v.slice(from, to).split("\n");
  var out = lines.map(function (l) {
    return dir > 0 ? ind(ta) + l : l.replace(ta.dataset.web ? /^( {1,2}|\t)/ : /^( {1,4}|\t)/, "");
  });
  var block = lines.join("\n");
  var next = out.join("\n");
  if (next === block) return;
  ta.setSelectionRange(from, to);
  editText(ta, next);
  var first = out[0].length - lines[0].length;
  ta.setSelectionRange(Math.max(from, s + first), Math.max(from, e + next.length - block.length));
}
function tabAction(ta, dir) {
  var multi = ta.value.slice(ta.selectionStart, ta.selectionEnd).indexOf("\n") >= 0;
  if (dir < 0 || multi) shiftLines(ta, dir);
  else editText(ta, ind(ta));
}
// ---- web code helpers: pairs, smart Enter, re-indent (tags are never closed for the student) ----
var VOID_TAGS = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|!doctype)$/i;
var PAIRS = { '"': '"', "(": ")", "[": "]", "{": "}" };
function insertPair(ta, open) {
  var s = ta.selectionStart;
  editText(ta, open + PAIRS[open]);
  ta.setSelectionRange(s + 1, s + 1);
}
function insertSym(ta, sym) {
  if (ta.dataset.web && sym === '"' && ta.selectionStart === ta.selectionEnd) insertPair(ta, '"');
  else editText(ta, sym);
}
function opensBlock(before) {
  var m = /<([a-z][a-z0-9-]*)(\s[^<>]*)?>\s*$/i.exec(before);
  if (m && !VOID_TAGS.test(m[1]) && !/\/\s*>\s*$/.test(m[0])) return true;
  return /[{(\[]\s*$/.test(before);
}
function reindentWeb(code) {
  var depth = 0;
  var inPre = false;
  var inComment = false;
  var inBlock = ""; // "style" or "script": only there do { } ( ) [ ] open and close blocks
  var pad = function (n) {
    return "  ".repeat(Math.max(0, n));
  };
  return String(code)
    .split("\n")
    .map(function (line) {
      var t = line.trim();
      if (inPre) {
        if (/<\/pre>/i.test(t)) inPre = false;
        return line;
      }
      if (!t) return "";
      if (inComment) {
        if (t.indexOf("-->") >= 0) inComment = false;
        return pad(depth) + t;
      }
      var c = t.replace(/<!--[\s\S]*?-->/g, "");
      if (/<!--/.test(c)) {
        inComment = true;
        c = c.replace(/<!--[\s\S]*$/, "");
      }
      if (inBlock) {
        if (!new RegExp("</" + inBlock + "\\s*>", "i").test(c)) {
          var lead0 = /^[})\]]/.test(c) ? 1 : 0;
          var out0 = pad(depth - lead0) + t;
          depth = Math.max(0, depth + (c.match(/[{(\[]/g) || []).length - (c.match(/[})\]]/g) || []).length);
          return out0;
        }
        inBlock = "";
      }
      c = c.replace(/"[^"]*"/g, '""'); // a ">" or a "<" inside an attribute value is not a tag
      var lead = ((/^(?:<\/[a-z][a-z0-9-]*\s*>\s*)+/i.exec(c) || [""])[0].match(/<\//g) || []).length;
      var out = pad(depth - lead) + t;
      var opens = 0;
      (c.match(/<([a-z][a-z0-9-]*)(\s[^<>]*)?>/gi) || []).forEach(function (tag) {
        var name = /^<([a-z][a-z0-9-]*)/i.exec(tag)[1];
        if (!VOID_TAGS.test(name) && !/\/\s*>$/.test(tag)) opens++;
      });
      var closes = (c.match(/<\/[a-z][a-z0-9-]*\s*>/gi) || []).length;
      depth = Math.max(0, depth + opens - closes);
      var blk = /<(style|script)[\s>]/i.exec(c);
      if (blk && !new RegExp("</" + blk[1] + "\\s*>", "i").test(c)) inBlock = blk[1].toLowerCase();
      if (/<pre[\s>]/i.test(c) && !/<\/pre>/i.test(c)) inPre = true;
      return out;
    })
    .join("\n");
}
function reindentField(ta, fn) {
  var next = (fn || reindentWeb)(ta.value);
  if (next === ta.value) return;
  ta.focus();
  ta.setSelectionRange(0, ta.value.length);
  editText(ta, next);
}
function codeEditor(ta, web, pairs) {
  if (web) ta.dataset.web = "1";
  ta.addEventListener("keydown", function (e) {
    if (ta.readOnly) return;
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      ta.dataset.free = "1"; // the next Tab leaves the box (keyboard users are never trapped)
      return;
    }
    if (e.key === "Tab") {
      if (ta.dataset.free) {
        delete ta.dataset.free;
        return;
      }
      e.preventDefault();
      tabAction(ta, e.shiftKey ? -1 : 1);
      return;
    }
    delete ta.dataset.free;
    var v = ta.value;
    var s = ta.selectionStart;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (pairs && codeLangOf(ta) === "algo") {
        fixRange(ta, lineStartOf(v, s), s); // finsi -> FinSi before the new line starts
        v = ta.value;
        s = ta.selectionStart;
      }
      var before = v.slice(lineStartOf(v, s), s);
      var indent = /^[ \t]*/.exec(before)[0];
      if (web) {
        var after = v.slice(ta.selectionEnd, ta.selectionEnd + 2);
        var opens = opensBlock(before);
        if (opens && (after === "</" || /^[})\]]/.test(after))) {
          editText(ta, "\n" + indent + ind(ta) + "\n" + indent); // between "<ul>" and "</ul>": the content goes in the middle
          var c = s + 1 + indent.length + ind(ta).length;
          ta.setSelectionRange(c, c);
        } else editText(ta, "\n" + indent + (opens ? ind(ta) : ""));
        return;
      }
      editText(ta, "\n" + indent + (OPENER.test(before) ? INDENT : ""));
      return;
    }
    if ((web || pairs) && s === ta.selectionEnd) {
      var nx = v.charAt(s);
      if (nx === e.key && (e.key === '"' || e.key === ")" || e.key === "]" || e.key === "}")) {
        e.preventDefault(); // typing the closing mark that is already there just steps over it
        ta.setSelectionRange(s + 1, s + 1);
        return;
      }
      if (PAIRS[e.key] && !/\w/.test(nx)) {
        e.preventDefault();
        insertPair(ta, e.key);
        return;
      }
      if (e.key === "Backspace" && s > 0 && PAIRS[v.charAt(s - 1)] === nx) {
        e.preventDefault(); // deleting the opening mark of an empty pair removes both
        ta.setSelectionRange(s - 1, s + 1);
        editText(ta, "");
        return;
      }
    }
    if (e.key === "Backspace" && s === ta.selectionEnd && s > 0) {
      var lead = v.slice(lineStartOf(v, s), s);
      if (lead.length > 1 && /^ +$/.test(lead)) {
        e.preventDefault(); // delete back to the previous indentation step
        var step = web ? 2 : 4;
        ta.setSelectionRange(s - (lead.length % step || step), s);
        editText(ta, "");
      }
    }
  });
  // phone keyboards often send the line break without a usable keydown: fix the line that was just left
  ta.addEventListener("input", function (e) {
    if (!pairs || e.inputType !== "insertLineBreak" || codeLangOf(ta) !== "algo") return;
    var c = ta.selectionStart;
    if (c < 1) return;
    fixRange(ta, lineStartOf(ta.value, c - 1), c - 1);
  });
  ta.addEventListener("blur", function () {
    delete ta.dataset.free;
  });
}
function codeLangOf(ta) {
  var w = ta.closest ? ta.closest(".pg-win") : null;
  return w ? w.getAttribute("data-lang") : "";
}
// rewrites the keywords of v[a..b] and keeps the caret where it was (Ctrl+Z still works)
function fixRange(ta, a, b) {
  var seg = ta.value.slice(a, b);
  var fx = fixAlgoCase(seg);
  if (fx === seg) return;
  var c = ta.selectionStart;
  ta.setSelectionRange(a, b);
  editText(ta, fx);
  var nc = c >= b ? c + (fx.length - seg.length) : Math.min(c, a + fx.length);
  ta.setSelectionRange(nc, nc);
}

function autoGrow(ta) {
  // starts small and grows with what is typed (up to a limit, then it scrolls)
  if (!ta.scrollHeight) return; // not on screen (a closed exercise): try again when it opens
  if (ta.closest && ta.closest(".pg-edit")) {
    ta.style.height = ""; // code window: the box has a fixed maximum height and scrolls, the field just fills it
    return;
  }
  ta.style.height = "auto";
  ta.style.height = Math.min(ta.scrollHeight + 2, 380) + "px";
}

var SWAP_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/></svg>';
// the language an answer is written in: what the student chose for this exercise, else what the exercise asks, else the lesson tab last used
function answerLang(ch, ex) {
  try {
    var v = window.localStorage.getItem("cl.alang." + ch.id + "/" + ex.id);
    if (v === "algo" || v === "python") return v;
  } catch (e) {}
  return ex.lang === "algo" || ex.lang === "python" ? ex.lang : codeLang;
}
// does this question ask the student to WRITE code (then its box is a code window), or to answer in words / numbers?
// Only the instruction counts: a writing verb (Écrivez, Développez, Complétez, Traduisez, Corrigez, Proposez...) followed by something
// that is code (fonction, procédure, module, algorithme, version, lignes, nom(...)...). The words "fonction" or "algorithme" alone,
// as in "Que calcule cette fonction ?", only name the code being studied, and the code blocks written inside the question are ignored.
var CODE_VERB = /^(?:(?:\d+|[a-z])[.)]\s*)?(écrivez|ecrivez|écris|ecris|écrire|ecrire|développez|developpez|développer|developper|complétez|completez|compléter|completer|traduisez|traduire|implémentez|implementez|implémenter|implementer|programmez|programmer|codez|coder|réécrivez|reecrivez|réécrire|reecrire|rédigez|redigez|rédiger|rediger|corrigez|corriger|proposez|proposer)\b/i;
var CODE_OBJECT = /(fonction|proc[eé]dure|module|algorithme|version|programme|\bcode\b|lignes?\b|boucle|instruction|python|\bdef\b|correction|\b[A-Za-z_][A-Za-z_0-9]*\s*\()/i;
function asksForCode(text) {
  var t = String(text || "").replace(/```[\s\S]*?```/g, "\n");
  return t.split(/(?:[.?!:;]\s+|\n)+/).some(function (piece) {
    piece = piece.trim();
    return CODE_VERB.test(piece) && CODE_OBJECT.test(piece);
  });
}
/* The empty cells of a table in a série are fields to fill in. Their values live in the answer box, one line "▸ 3 → 7" per cell
   (so they are saved, counted and locked like any answer); the box is the source, the cells a convenient view of it. */
function bindCells(root, ta, locked) {
  var cells = Array.prototype.slice.call(root.querySelectorAll("input.ch-cell"));
  if (!cells.length) return;
  var cols = {};
  cells.forEach(function (c) {
    cols[c.dataset.col] = 1;
  });
  var multi = Object.keys(cols).length > 1;
  var keyOf = function (c) {
    return c.dataset.row + (multi ? " · " + c.dataset.col : "");
  };
  var lines = function () {
    return String(ta.value || "").split("\n");
  };
  var read = function () {
    var map = {};
    lines().forEach(function (ln) {
      var m = /^▸ (.*?) → (.*)$/.exec(ln);
      if (m) map[m[1]] = m[2];
    });
    return map;
  };
  var fillFromBox = function () {
    var map = read();
    cells.forEach(function (c) {
      c.value = map[keyOf(c)] || "";
    });
  };
  fillFromBox();
  cells.forEach(function (c) {
    c.disabled = !!locked;
    c.addEventListener("input", function () {
      var map = read();
      var rest = lines().filter(function (ln) {
        return ln.indexOf("▸ ") !== 0;
      });
      var out = [];
      cells.forEach(function (x) {
        var v = x.value.trim();
        if (v) out.push("▸ " + keyOf(x) + " → " + v);
      });
      // cells that belong to another table of the same box keep their line
      Object.keys(map).forEach(function (k) {
        if (!cells.some(function (x) { return keyOf(x) === k; })) out.push("▸ " + k + " → " + map[k]);
      });
      var tail = rest.join("\n").replace(/^\n+/, "");
      ta.value = out.join("\n") + (out.length && tail ? "\n\n" : "") + tail;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });
}
function answerBox(ch, ex, boxId, placeholder, onInput, rows, asCode, fieldOnly) {
  // fieldOnly: one field of a web exercise that has several questions (a plain box, not the whole web editor)
  var webEd = ex.lang === "html";
  // an exercise of Programmation that asks to write code gets the code window, in the language it names (else the one the student uses)
  var progCode = !!asCode && (ex.lang === "algo" || ex.lang === "python" || (!ex.lang && ch.subject === "prog"));
  var dk = ch.id + "/" + ex.id + "#" + boxId;
  var ta = el("textarea", "ex-answer");
  ta.rows = rows || 2;
  ta.maxLength = ANSWER_MAX;
  ta.spellcheck = false;
  ta.setAttribute("autocapitalize", "off");
  ta.setAttribute("autocorrect", "off");
  ta.setAttribute("autocomplete", "off");
  ta.setAttribute("dir", "ltr");
  ta.setAttribute("lang", "fr");
  ta.placeholder = placeholder;
  ta.value = drafts[dk] || "";
  var starter = "";
  if (webEd && !fieldOnly && drafts[dk] === undefined && wantsStarter(ex)) {
    // nothing typed yet: the base of the page is already there, with a title that fits this exercise
    starter = skeletonHtml(starterTitle(ch, ex));
    ta.value = starter;
    var placed = false;
    ta.addEventListener("focus", function () {
      if (placed) return;
      placed = true;
      setTimeout(function () {
        // after the click has put its own caret: start inside <body>
        if (ta.value === starter) {
          var c = skeletonCaret(starter);
          ta.setSelectionRange(c, c);
        }
      }, 0);
    });
  }
  codeEditor(ta, webEd && (!fieldOnly || !!asCode), progCode);
  ta.addEventListener("input", function () {
    drafts[dk] = ta.value;
    autoGrow(ta);
    queueSave(ch.id, ex.id);
    onInput();
  });
  setTimeout(function () {
    autoGrow(ta); // once it is in the page (a saved answer comes back already long)
  }, 0);
  ta.addEventListener("blur", function () {
    flushSave(ch.id, ex.id);
  });
  // under the box while writing: symbols that are not on the keyboard (algorithm arrow, comparisons),
  // and, on touch screens that have no Tab key, indent / outdent
  var tools = el("div", "ex-tools");
  var symbols =
    webEd
      ? WEB_SYMBOLS
      : [
          ["←", "symArrow"],
          ["≠", "symNe"],
          ["≤", "symLe"],
          ["≥", "symGe"],
        ];
  symbols.forEach(function (b) {
    var btn = el("button", "ex-tool is-sym", b[0]);
    btn.type = "button";
    btn.title = webEd ? b[0] : t(b[1]);
    btn.setAttribute("aria-label", webEd ? b[0] : t(b[1]));
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault(); // keep the keyboard open and the caret where it is
    });
    btn.addEventListener("click", function () {
      ta.focus();
      insertSym(ta, b[0]);
    });
    tools.append(btn);
  });
  [
    ["indent", 1],
    ["outdent", -1],
  ].forEach(function (b) {
    var btn = el("button", "ex-tool is-touch", (b[1] > 0 ? "⇥ " : "⇤ ") + t(b[0]));
    btn.type = "button";
    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
    });
    btn.addEventListener("click", function () {
      ta.focus();
      tabAction(ta, b[1]);
    });
    tools.append(btn);
  });
  var wrap = el("div", "ex-box");
  if (webEd && !fieldOnly) {
    var fsKey = ch.id + "/" + ex.id;
    // the files of this exercise: only index.html at first, the student makes the others (saved as answer "fs").
    // An answer saved before the explorer existed has its style.css / script.js text under "1", "2": those files are kept.
    var legacy = [];
    webFilesOf(ex)
      .slice(1)
      .forEach(function (nm, i) {
        if (drafts[fsKey + "#" + (i + 1)]) legacy.push([i + 1, nm]);
      });
    var fsm = fsParse(
      drafts[fsKey + "#fs"] || (legacy.length ? JSON.stringify({ f: legacy, d: [], n: legacy[legacy.length - 1][0] + 1 }) : ""),
      []
    );
    var files = [{ id: 0, name: "index.html", lang: "html", ta: ta }];
    fsm.files.forEach(function (f) {
      files.push({ id: f.id, name: f.path, lang: langOfName(f.path), ta: fileField(ch, ex, f.id, onInput) });
    });
    var mw = codeWindow("html");
    var fsFx = null;
    var fsSink = null;
    var mtools = fileTools(files, function () {
      return starterTitle(ch, ex);
    });
    mw.useFiles(files, function (i) {
      mtools.sync(i);
      if (fsFx) fsFx.refresh();
    });
    var fileById = function (id) {
      for (var k = 0; k < files.length; k++) if (files[k].id === id) return files[k];
      return null;
    };
    // a file or a folder was created or deleted (in the explorer of this window or in the playground): keep it, and tell the answer boxes
    var syncNames = function () {
      files.forEach(function (f) {
        if (!f.id) return;
        for (var k = 0; k < fsm.files.length; k++) if (fsm.files[k].id === f.id && fsm.files[k].path !== f.name) mw.renameFile(f, fsm.files[k].path);
      });
    };
    var applyFs = function (evt) {
      fsApply(fsm, evt);
      syncNames(); // a file or folder renamed: the tabs follow
      if (evt.t === "file") {
        if (!fileById(evt.id)) mw.addFile({ id: evt.id, name: evt.path, lang: langOfName(evt.path), ta: fileField(ch, ex, evt.id, onInput) }, false);
      } else if (evt.t === "del") {
        evt.ids.forEach(function (id) {
          var f = fileById(id);
          if (f) mw.removeFile(f);
          drafts[fsKey + "#" + id] = ""; // saved over the old text, so a deleted file leaves nothing behind
        });
      }
      drafts[fsKey + "#fs"] = fsToDraft(fsm);
      queueSave(ch.id, ex.id);
      if (fsSink)
        fsSink(
          files.slice(1).map(function (f) {
            return f.ta;
          })
        );
      if (fsFx) fsFx.refresh();
      mw.paint();
    };
    var mediaScope = "ex:" + ch.id + "/" + ex.id;
    fsFx = fileExplorer({
      model: fsm,
      lang: ctx && ctx.getLang ? ctx.getLang() : "fr",
      media: mediaStore(mediaScope),
      onInsert: function (it) {
        var c = mw.current();
        if (!c || !c.ta) return;
        c.ta.focus();
        insertSym(c.ta, snippetOf(it));
      },
      canEdit: function () {
        return !ta.readOnly; // once the exercise is evaluated the files can be read, not changed
      },
      current: function () {
        var c = mw.current();
        return c ? c.id : 0;
      },
      onOpen: function (id) {
        var f = fileById(id);
        if (f) mw.showFile(f);
      },
      icon: function (path) {
        return LANG_ICON[langOfName(path)] || "";
      },
      onChange: applyFs,
    });
    var mopen = editorButton();
    mopen.addEventListener("click", function () {
      var em = /```htmlview\n?([\s\S]*?)```/.exec(ch.session === "pratique" && ch.paper ? ch.paper : ex.statement || "");
      openPlayground({
        files: files.map(function (f) {
          return { id: f.id, name: f.name, lang: f.lang, value: f.ta.value };
        }),
        fs: fsClone(fsm),
        mediaScope: mediaScope,
        canEdit: function () {
          return !ta.readOnly;
        },
        title: starterTitle(ch, ex),
        tone: ex.difficulty === "bac" || ex.difficulty === "medium" ? ex.difficulty : "easy",
        rich: ch.session === "pratique" && !!(ch.paper || ch.sheets),
        figures: ch.figures,
        statement: (ch.session === "pratique" && ch.sheets ? ch.sheets.join("\n\n") : ch.session === "pratique" && ch.paper ? ch.paper : ex.statement || "")
          .replace(/```htmlview\n?[\s\S]*?```/g, "")
          .replace(/\n[^\n]*:\s*$/, function (m) {
            return em ? "" : m; // "Résultat attendu :" introduced the expected page, which now has its own tab
          })
          .trim(),
        expected: em ? em[1].replace(/\n+$/, "") : "",
        onChange: function (v, id) {
          var f = fileById(id);
          if (!f) return;
          f.ta.value = v;
          f.ta.dispatchEvent(new Event("input", { bubbles: true })); // saves the draft and repaints the colours
        },
        onStructure: applyFs,
        onClose: function () {
          files.forEach(function (f) {
            autoGrow(f.ta);
          });
          if (fsFx) fsFx.refresh();
        },
      });
    });
    mw.bar.append(fsFx.button, mopen);
    fsFx.mount(mw.win);
    mtools.el.classList.add("pg-tools");
    mw.win.append(mtools.el);
    if (ch.session === "pratique") {
      // a practical exam: the answer is written in the editor, which opens straight away (no small box on the page)
      var big = editorButton(true);
      big.addEventListener("click", function () {
        mopen.click();
      });
      wrap.append(big);
    } else wrap.append(mw.win);
    setTimeout(function () {
      mw.paint();
      autoGrow(ta);
    }, 0);
    return {
      wrap: wrap,
      ta: ta,
      extra: files.slice(1).map(function (f) {
        return f.ta;
      }),
      // the card follows the files: the ones the student creates are counted too (empty answer?) and locked after the evaluation
      onFiles: function (fn) {
        fsSink = fn;
      },
    };
  }
  if (progCode) {
    var curLang = answerLang(ch, ex);
    var pw = codeWindow(curLang);
    pw.win.classList.add("is-answer");
    pw.useField(ta);
    var openFull = editorButton();
    openFull.addEventListener("click", function () {
        openCodeFull({
          code: ta.value,
          lang: curLang,
          onChange: function (v) {
            ta.value = v;
            ta.dispatchEvent(new Event("input", { bubbles: true })); // saves the draft and repaints the colours
          },
          onClose: function () {
            pw.paint();
            autoGrow(ta);
          },
        });
    });
    pw.bar.append(openFull);
    ta.addEventListener("input", function () {
      autoGrow(ta);
    });
    tools.classList.add("pg-tools");
    pw.win.append(tools);
    // bottom right, icon only: write the answer in the other language (the exercise decides which one shows first)
    var swap = el("button", "pg-swap");
    swap.type = "button";
    function paintSwap() {
      var other = curLang === "algo" ? "python" : "algo";
      swap.innerHTML = SWAP_ICON + (LANG_ICON[other] || ""); // static, trusted SVG
      swap.title = other === "python" ? t("toPython") : t("toAlgo");
      swap.setAttribute("aria-label", swap.title);
      pw.win.setAttribute("data-lang", curLang);
    }
    swap.addEventListener("click", function () {
      curLang = curLang === "algo" ? "python" : "algo";
      try {
        window.localStorage.setItem("cl.alang." + ch.id + "/" + ex.id, curLang);
      } catch (e) {}
      pw.setLang(curLang);
      paintSwap();
    });
    paintSwap();
    tools.append(swap); // always visible (the tools row of an answer window stays open), so the button never moves under the finger
    wrap.append(pw.win);
    setTimeout(function () {
      pw.paint();
      autoGrow(ta);
    }, 0);
    return { wrap: wrap, ta: ta };
  }
  wrap.append(ta, tools);
  return { wrap: wrap, ta: ta };
}

// the exercise the student has reached: the first one that is neither finished nor marked "to review"
function currentExerciseId(ch) {
  var list = S.cur && S.cur.id === ch.id && S.cur.exercises ? S.cur.exercises : [];
  var st = statusOf(ch.id);
  for (var i = 0; i < list.length; i++) {
    if (!st[list[i].id]) return list[i].id;
  }
  return null;
}

// true when none or most (more than half) of the answer boxes are empty: such an exercise is Faux without asking
function mostlyEmpty(boxes) {
  if (!boxes.length) return false;
  var empty = boxes.filter(function (b) {
    return !String(b.value || "").trim();
  }).length;
  return empty * 2 > boxes.length;
}
var autoMarked = {}; // "chapterId/exId" -> the automatic Faux was already sent once

function exerciseCard(ch, ex, index) {
  var key = ch.id + "/" + ex.id;
  var st = statusOf(ch.id)[ex.id];
  var diff = ex.difficulty === "bac" || ex.difficulty === "medium" ? ex.difficulty : "easy";
  var wide = !!(window.matchMedia && window.matchMedia("(min-width: 801px)").matches);
  // only the exercise the student has reached is open; every other one is a row that opens on a click (answers included).
  // Wide screens: any number can be open. Phones: one at a time (null = the student closed them all)
  var reached = currentExerciseId(ch) === ex.id;
  // one exercise open at a time (wide screens too): opening another one closes the previous one
  var isOpenCard = true; // the page shows one exercise at a time (the one picked on the path), always open
  // exercises come one at a time: the ones after the one the student has reached stay locked until it is finished
  var reachedId = currentExerciseId(ch);
  var locked = !st && !!reachedId && !reached && ch.kind !== "devoir" && ch.kind !== "serie";
  if (locked) isOpenCard = false;
  var card = el(
    "article",
    "ex-card ex-solo d-" + diff + (index % 2 ? " is-b" : " is-a") + (st ? " is-" + st : "") + (isOpenCard ? "" : " is-collapsed") + (locked ? " is-locked" : "")
  );
  card.id = "ex-" + ex.id;
  if (ch.kind === "devoir" && Array.isArray(ex.questions) && ex.questions.length) card.classList.add("dv-flat");
  var pin = el("span", "ex-pin");
  pin.innerHTML = st === "done" ? ICON_CHECK_PIN : st === "mid" ? ICON_MID_PIN : st === "review" ? ICON_REVIEW_PIN : ""; // static, trusted SVG
  var panel = el("div", "ex-panel");
  var work = el("div", "ex-work");
  var hints = hintsOf(ex);
  var usedN = Math.min(hintShown[key] || 0, hints.length);
  var usedTxt = usedN ? tf("hintsUsed", { n: usedN, total: hints.length }) : "";

  var head = el("div", "ex-head");
  head.append(el("span", "ex-num", (index < 9 ? "0" : "") + (index + 1)));
  head.append(el("span", "ex-diff is-" + diff, t("d_" + diff)));
  if (st) head.append(el("span", "ex-state is-" + st, t(st)));
  if (usedTxt) head.append(el("span", "ex-hints-used", usedTxt));
  // phones: a tappable row (number, level, state, one-line preview); only one exercise is open at a time
  var sum = el("button", "ex-sum");
  sum.type = "button";
  sum.setAttribute("aria-expanded", isOpenCard ? "true" : "false");
  sum.append(el("span", "ex-num", (index < 9 ? "0" : "") + (index + 1)), el("span", "ex-diff is-" + diff, t("d_" + diff)));
  if (st) sum.append(el("span", "ex-state is-" + st, t(st)));
  sum.append(el("span", "ex-chev"));
  if (locked) {
    // no statement, no answers: just the row, with a lock and the reason
    sum.disabled = true;
    sum.setAttribute("aria-expanded", "false");
    sum.title = t("exLocked");
    var lockIco = el("span", "ex-lock");
    lockIco.innerHTML = ICON_LOCK; // static, trusted SVG
    sum.append(lockIco, el("span", "ex-preview ex-locked-text", t("exLocked")));
    panel.append(sum);
    card.append(pin, panel);
    return card;
  }
  var isWeb = ex.lang === "html";
  // a web exercise with numbered questions also gets one field per question, like Programmation
  // (except an exercise already evaluated with a whole page written in the editor: that answer stays visible)
  var split = ex.oneBox || (isWeb && st && drafts[ch.id + "/" + ex.id + "#0"]) ? null : splitQuestions(ex.statement);
  var prev = previewOf(ex.statement);
  if (prev) sum.append(el("span", "ex-preview", prev));
  sum.addEventListener("click", function () {
    openEx[ch.id] = isOpenCard ? null : ex.id;
    render();
    if (!isOpenCard) {
      setTimeout(function () {
        var c = document.getElementById("ex-" + ex.id);
        if (c) c.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    }
  });
  var cellsOn = ch.kind === "serie";
  var introCode = !!split && asksForCode(split.intro); // « Écrire les fonctions suivantes. » then the questions only name them
  panel.append(sum, head, md(split ? split.intro : ex.statement, { cells: cellsOn && !split }));
  // an exercise can point to an animation ("viz": "tri-bulles"): a round button opens the same split-screen box as in the course
  if (ex.viz && hasAlgoViz(ex.viz)) {
    var vz = el("button", "ex-viz");
    vz.type = "button";
    vz.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
    vz.append(el("span", "", (ctx.getLang() === "ar" ? "رسم متحرك · " : "Animation · ") + algoTitle(ex.viz, ctx.getLang())));
    vz.addEventListener("click", function () {
      openAlgoViz(ex.viz, vizOpts());
    });
    panel.append(vz);
  }
  card.append(pin, panel, work);

  // hints come one at a time: each click puts the next hint on screen in place of the previous one
  if (hints.length && !st) {
    var shown = Math.min(hintShown[key] || 0, hints.length);
    if (shown > 0) {
      var hint = el("div", "ex-hint");
      hint.append(
        el("span", "ex-hint-tag", hints.length > 1 ? tf("hintLabel", { n: shown, total: hints.length }) : t("hintLabelOne")),
        md(hints[shown - 1])
      );
      panel.append(hint);
    }
    if (shown < hints.length) {
      var hintBtn = el(
        "button",
        "ex-link",
        shown === 0 ? t("hint") : tf("hintNext", { n: shown + 1, total: hints.length })
      );
      hintBtn.type = "button";
      hintBtn.addEventListener("click", function () {
        hintShown[key] = shown + 1;
        queueSave(ch.id, ex.id);
        flushSave(ch.id, ex.id);
        card.replaceWith(exerciseCard(ch, ex, index));
      });
      panel.append(hintBtn);
    }
  }

  var isOpen = !!revealed[key] || (!!st && solutions[key] !== undefined);
  if (st && !isOpen && isOpenCard && !autoSol[key]) {
    // already evaluated: no button, the solution just shows
    autoSol[key] = true;
    loadSolution(ch.id, ex.id)
      .then(function () {
        revealed[key] = true;
        card.replaceWith(exerciseCard(ch, ex, index));
      })
      .catch(function (e) {
        console.warn("Couldn’t load the solution:", e);
        autoSol[key] = false;
        rowError[key] = t("solFail");
        card.replaceWith(exerciseCard(ch, ex, index));
      });
  }
  // a field per question (set in the data): the fields are the answers, no extra free box
  var hasQ = Array.isArray(ex.questions) && ex.questions.length > 0;
  var ansHost = null; // the "Mes réponses" box: the thinking-timer button sits right above it
  var boxes = [];
  var wraps = [];
  var refresh = function () {};
  var onType = function () {
    refresh(); // writing an attempt can open the solution right away
  };
  // chapters and series: the questions are read first (text only), then ONE outer box "Mes réponses" with an answer place per question, then the correction
  var newAnsBox = function () {
    var ab = el("section", "dv-ansbox");
    ab.append(el("h3", "dv-ansbox-h", t("dvAnswers")));
    return ab;
  };
  if (hasQ && ch.kind === "devoir") {
    // nothing here: the fields of the answers panel are the answers
  } else if (hasQ) {
    if (split) {
      var qList0 = el("div", "ex-qlist");
      split.questions.forEach(function (q) {
        var item0 = el("div", "ex-q");
        var qh0 = el("div", "ex-q-head");
        qh0.append(el("span", "ex-q-n", String(q.n)), md(q.text, { cells: false }));
        item0.append(qh0);
        qList0.append(item0);
      });
      work.append(qList0);
    }
    var qf2 = dvQuestions(ch, ex);
    var ab2 = newAnsBox();
    ab2.append(qf2);
    if (qf2.chk) {
      var ft2 = el("div", "dv-foot");
      ft2.append(qf2.chk);
      ab2.append(ft2);
    }
    work.append(ab2);
    ansHost = ab2;
  } else if (split) {
    var qList = el("div", "ex-qlist");
    var ab = newAnsBox();
    var cards = el("div", "dv-qs");
    split.questions.forEach(function (q) {
      var item = el("div", "ex-q");
      var qh = el("div", "ex-q-head");
      qh.append(el("span", "ex-q-n", String(q.n)), md(q.text, { cells: cellsOn }));
      item.append(qh);
      qList.append(item);
      var isCodeQ = asksForCode(q.text) || (introCode && !/\|[ \t]*\|[ \t]*(\n|$)/.test(q.text));
      var bx = answerBox(ch, ex, String(q.n), tf("qPlaceholder", { n: q.n }), onType, undefined, isCodeQ, isWeb);
      var qc = el("div", "dv-q dv-q-free" + (isCodeQ ? " is-editor" : ""));
      var qhd = el("h4", "dv-q-h");
      qhd.append(el("span", "dv-q-n", "Q" + q.n), el("span", "dv-q-type", t(isCodeQ ? "dvTyCode" : "dvTyText")));
      qc.append(qhd, bx.wrap);
      cards.append(qc);
      boxes.push(bx.ta);
      wraps.push(bx.wrap);
      bindCells(qh, bx.ta, !!st);
      // a question answered in the cells of its table needs no separate box (the box stays, hidden, as the stored answer)
      if (qh.querySelector("input.ch-cell") && !asksForCode(q.text)) qc.style.display = "none";
    });
    ab.append(cards);
    work.append(qList, ab);
    ansHost = ab;
  } else {
    var labelText = t("answerLabel") + (CODE_LABEL[ex.lang] ? " · " + CODE_LABEL[ex.lang] : "");
    var label = isWeb ? el("div", "pg-code-wrap") : el("label", "ex-label", labelText);
    if (isWeb) work.append(el("div", "ex-label", labelText));
    var bx1 = answerBox(ch, ex, "0", t("answerPlaceholder"), onType, 4, asksForCode(ex.statement));
    label.append(bx1.wrap);
    boxes.push(bx1.ta);
    if (cellsOn && !split) bindCells(panel, bx1.ta, !!st);
    (bx1.extra || []).forEach(function (b) {
      boxes.push(b); // style.css, script.js: locked after the evaluation, and counted when checking for an empty answer
    });
    if (bx1.onFiles)
      bx1.onFiles(function (list) {
        boxes.length = 1; // the page, then the files that exist now
        list.forEach(function (b) {
          boxes.push(b);
        });
      });
    wraps.push(bx1.wrap);
    if (isWeb) {
      work.append(label);
    } else {
      work.append(label);
    }
  }
  if (st) {
    // evaluated once: the answer can no longer be changed
    boxes.forEach(function (b) {
      b.readOnly = true;
    });
    wraps.forEach(function (w) {
      w.classList.add("is-locked");
    });
  }
  var savedLine = el("small", "ex-saved");
  work.append(savedLine);
  if (saveState[key]) {
    var sv = saveState[key];
    savedLine.textContent = sv === "saving" ? t("saving") : sv === "saved" ? "✓ " + t("savedAns") : t("saveAnsFail");
    savedLine.classList.toggle("is-error", sv === "error");
  }

  if (!isOpen && st && !rowError[key]) {
    work.append(el("small", "ex-saved", t("loadSol")));
  } else if (!isOpen) {
    var actions = el("div", "ex-actions");
    var show = el("button", "pc-btn", t("showSolution"));
    show.type = "button";
    var needT = st || ch.kind === "devoir" ? 0 : thinkNeed(ex, diff); // a devoir has no thinking timer
    var started = function () {
      return thinkSpent[key] !== undefined;
    };
    var timeLeft = function () {
      return Math.max(0, needT - (thinkSpent[key] || 0));
    };
    var unlocked = function () {
      if (st || needT <= 0 || hasAttempt(key)) return true; // an attempt opens the solution; the timer is the other way
      return started() && timeLeft() <= 0;
    };
    var timerOnTop = ch.kind === "serie"; // in a série the timer is the banner button: here the solution only waits for it
    // icon-only button while the countdown runs: stops it and goes back to "Commencer"
    var stopBtn = el("button", "pc-stop");
    stopBtn.type = "button";
    stopBtn.hidden = true;
    stopBtn.title = t("thinkStop");
    stopBtn.setAttribute("aria-label", t("thinkStop"));
    stopBtn.innerHTML = ICON_RESET; // static, trusted SVG
    stopBtn.addEventListener("click", function () {
      delete thinkSpent[key];
      saveThink();
      paintShow();
    });
    var paintShow = function () {
      if (timerOnTop) {
        var ok = unlocked();
        show.disabled = !ok;
        show.textContent = t("showSolution");
        show.classList.remove("is-timing", "is-start");
        show.classList.toggle("is-locked", !ok);
        show.title = ok ? "" : tf("thinkLocked", { t: mmss(needT) });
        stopBtn.hidden = true;
        return;
      }
      var l = timeLeft();
      var tried = hasAttempt(key);
      var waiting = !st && needT > 0 && started() && l > 0 && !tried;
      stopBtn.hidden = !waiting;
      var notYet = !st && needT > 0 && !started() && !tried;
      show.disabled = !unlocked() && !notYet;
      show.textContent = notYet ? tf("thinkStart", { t: mmss(needT) }) : waiting ? tf("thinkWait", { t: mmss(l) }) : t("showSolution");
      show.classList.toggle("is-timing", waiting);
      show.classList.toggle("is-start", notYet);
      show.style.setProperty("--tp", Math.min(100, ((needT - l) / needT) * 100) + "%");
    };
    // the orange chrono alert while the thinking timer has not been started
    var thinkWarn = timerAlert();
    thinkWarn.classList.add("is-ex");
    var paintShow0 = paintShow;
    paintShow = function () {
      paintShow0();
      thinkWarn.hidden = !(!st && needT > 0 && !started());
    };
    // no chrono alert any more: writing an attempt is enough to open the solution (the timer stays as an optional way)
    paintShow();
    refresh = paintShow;
    if (needT > 0) thinkTimers[key] = { card: card, update: paintShow };
    show.addEventListener("click", async function () {
      if (!st && needT > 0 && !started() && !hasAttempt(key)) {
        thinkSpent[key] = 0; // "start": the countdown begins now
        saveThink();
        paintShow();
        return;
      }
      show.disabled = true;
      try {
        if (solutions[key] === undefined) await loadSolution(ch.id, ex.id);
        revealed[key] = true;
        rowError[key] = "";
      } catch (e) {
        console.warn("Couldn’t load the solution:", e);
        rowError[key] = t("solFail");
      }
      card.replaceWith(exerciseCard(ch, ex, index));
    });
    actions.append(show, stopBtn);
    if (ansHost && ansHost.parentNode === work) {
      actions.classList.add("is-top");
      work.insertBefore(actions, ansHost);
    } else work.append(actions);
  } else {
    var sol = el("div", "ex-solution");
    sol.append(el("div", "ex-sol-title", t("solution")));
    // a solution written "1) … 2) …" shows one box per question, like the answers
    var solSplit = splitQuestions(solutions[key]);
    if (solSplit) {
      if (solSplit.intro) sol.append(md(solSplit.intro, { noRun: true }));
      solSplit.questions.forEach(function (q) {
        var sq = el("div", "ex-sol-q");
        sq.append(el("span", "ex-sol-qn", "Q" + q.n), md(q.text, { noRun: true }));
        sol.append(sq);
      });
    } else sol.append(md(solutions[key], { noRun: true }));
    var mark = el("div", "ex-actions");
    function choose(value, auto) {
      return async function () {
        await setStatus(ch.id, ex.id, value, { auto: !!auto });
        delete deskOpen[key]; // back to the default: the exercise the student has reached is the open one
        openEx[ch.id] = undefined;
        render();
        var nextId = currentExerciseId(ch);
        if (nextId) {
          setTimeout(function () {
            var nx = document.querySelector(".ex-parcours");
            if (nx) nx.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 0);
        }
      };
    }
    var autoWrong = !st && !hasQ && !!answersLoaded[ch.id] && mostlyEmpty(boxes); // saved answers must have been read, else an empty box proves nothing
    if (st) {
      var mine = el("div", "ex-eval is-" + st);
      mine.append(el("span", "ex-eval-k", t("evalMine")), el("b", "ex-eval-v", t(st)));
      sol.append(mine);
      if (st === "review" && !hasQ && answersLoaded[ch.id] && mostlyEmpty(boxes)) sol.append(el("p", "ex-eval-ask", t("evalAuto")));
    } else if (autoWrong) {
      sol.append(el("p", "ex-eval-ask", t("evalAuto")));
      if (!autoMarked[key]) {
        autoMarked[key] = true;
        setTimeout(choose("review", true), 0);
      } else {
        // the save failed once: one button to try again
        mark.classList.add("ex-eval-choices");
        var again = el("button", "pc-btn ev-review", t("retry"));
        again.type = "button";
        again.addEventListener("click", function () {
          again.disabled = true;
          choose("review", true)();
        });
        mark.append(again);
      }
    } else {
      mark.classList.add("ex-eval-choices");
      var ask = el("p", "ex-eval-ask", t("evalAsk"));
      var once = false;
      [["done", "evalOk"], ["mid", "evalMid"], ["review", "evalBad"]].forEach(function (c) {
        var b = el("button", "pc-btn ev-" + c[0], t(c[1]));
        b.type = "button";
        b.addEventListener("click", function () {
          if (once) return;
          once = true;
          mark.querySelectorAll("button").forEach(function (x) {
            x.disabled = true;
          });
          choose(c[0])();
        });
        mark.append(b);
      });
      sol.append(ask);
    }
    sol.append(mark);
    work.append(sol);
  }
  if ((isOpen || st) && ctx.sendRating) work.append(feedbackRow(ch, ex, key, index));
  if (rowError[key]) work.append(el("p", "set-msg", rowError[key]));
  return card;
}

/* "Ton avis ?": one tap to say the exercise was easy / fine / hard (read in the admin page), plus a link to write more */
var FB_CHOICES = [
  ["easy", "😀", "fbEasy"],
  ["ok", "🙂", "fbOk"],
  ["hard", "😣", "fbHard"],
];
function feedbackRow(ch, ex, key, index) {
  var row = el("div", "ex-fb");
  row.append(el("span", "ex-fb-ask", t("fbAsk")));
  var chips = el("div", "ex-fb-chips");
  var msg = el("small", "ex-fb-msg");
  var sent = ratings[key] !== undefined; // the opinion is sent once: afterwards it only shows what was chosen
  var paintChips = function () {
    chips.querySelectorAll(".fb-chip").forEach(function (x, i) {
      var on = FB_CHOICES[i][0] === ratings[key];
      x.classList.toggle("is-on", on);
      x.setAttribute("aria-pressed", on ? "true" : "false");
      x.disabled = sent;
    });
  };
  FB_CHOICES.forEach(function (c) {
    var b = el("button", "fb-chip");
    b.type = "button";
    b.append(el("span", "fb-emo", c[1]), document.createTextNode(t(c[2])));
    b.addEventListener("click", async function () {
      if (sent) return;
      var prev = ratings[key];
      sent = true;
      ratings[key] = c[0];
      paintChips();
      msg.textContent = "";
      try {
        await ctx.sendRating(ch.id, ex.id, c[0]);
        msg.textContent = "✓ " + t("fbThanks");
      } catch (e) {
        console.warn("Couldn’t send the rating:", e);
        sent = false;
        if (prev === undefined) delete ratings[key];
        else ratings[key] = prev;
        paintChips();
        msg.textContent = t("fbFail");
      }
    });
    chips.append(b);
  });
  paintChips();
  row.append(chips);
  var more = el("button", "ex-link", t("fbComment"));
  more.type = "button";
  more.addEventListener("click", function () {
    ctx.openFeedback({ chapterId: ch.id, exerciseId: ex.id, label: chapterTitle(ch) + " · #" + (index + 1) });
  });
  row.append(more, msg);
  return row;
}

var ICON_X =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';

function openNoteEditor(id, n) {
  editing = id;
  noteDraft = n
    ? { title: n.title || "", body: n.body || "", color: noteColorOf(n, 0) }
    : { title: "", body: "", color: NOTE_ORDER[S.notes.length % NOTE_ORDER.length] }; // a new note starts with the next colour in the cycle
  noteError = "";
  render();
}

function noteCard(ch, n, i) {
  var card = el("button", "note-card");
  card.type = "button";
  var color = noteColorOf(n, i);
  card.style.setProperty("--nc", NOTE_COLORS[color]);
  card.style.setProperty("--tape", NOTE_COLORS[color]);
  var title = el("b", "note-title", n.title || t("untitled"));
  title.setAttribute("dir", "auto");
  var body = el("span", "note-body", n.body || "");
  body.setAttribute("dir", "auto");
  var foot = el("span", "note-foot");
  foot.append(el("small", "note-date", dateLabel(n.updatedAt)), el("i", "note-dots"));
  card.append(title, body, foot);
  card.addEventListener("click", function () {
    openNoteEditor(n.id, n);
  });
  return card;
}

/* The note editor is a box in the middle of the screen (like the profile card), not a form inside the page */
var noteOverlay = null;
var noteKey = "";
var noteDownOnBackdrop = false;
function closeNote() {
  editing = null;
  noteError = "";
  render();
}
function noteModalBox(ch) {
  var isNew = editing === "new";
  var box = el("div", "modal modal-fixed note-modal");
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", isNew ? t("newNote") : t("noteEdit"));
  function paint() {
    box.style.setProperty("--nc", NOTE_COLORS[noteDraft.color]);
    box.style.setProperty("--nc-ink", NOTE_INK[noteDraft.color]);
  }
  paint();

  var x = el("button", "modal-x");
  x.type = "button";
  x.setAttribute("aria-label", t("cancel"));
  x.innerHTML = ICON_X; // static, trusted SVG
  x.addEventListener("click", closeNote);
  var band = el("div", "note-band");
  band.append(el("span", "note-band-title", isNew ? t("newNote") : t("noteEdit")));

  var form = el("div", "modal-scroll note-form");
  var title = el("input", "note-input");
  title.type = "text";
  title.maxLength = NOTE_TITLE_MAX;
  title.placeholder = t("noteTitle");
  title.value = noteDraft.title;
  title.setAttribute("dir", "auto");
  title.addEventListener("input", function () {
    noteDraft.title = title.value;
  });
  var body = el("textarea", "note-input note-textarea");
  body.maxLength = NOTE_BODY_MAX;
  body.rows = 8;
  body.placeholder = t("noteBody");
  body.value = noteDraft.body;
  body.setAttribute("dir", "auto");
  body.addEventListener("input", function () {
    noteDraft.body = body.value;
  });

  var colors = el("div", "note-colors");
  colors.setAttribute("role", "radiogroup");
  colors.setAttribute("aria-label", t("noteColor"));
  colors.append(el("span", "note-colors-label", t("noteColor")));
  var swatches = [];
  NOTE_ORDER.forEach(function (key) {
    var sw = el("button", "note-swatch");
    sw.type = "button";
    sw.setAttribute("role", "radio");
    sw.setAttribute("aria-label", t("nc_" + key));
    sw.title = t("nc_" + key);
    sw.style.setProperty("--sw", NOTE_COLORS[key]);
    sw.style.setProperty("--sw-ink", NOTE_INK[key]);
    sw.dataset.color = key;
    sw.addEventListener("click", function () {
      noteDraft.color = key;
      paint();
      swatches.forEach(function (o) {
        o.setAttribute("aria-checked", o.dataset.color === key ? "true" : "false");
      });
    });
    swatches.push(sw);
    colors.append(sw);
  });
  swatches.forEach(function (o) {
    o.setAttribute("aria-checked", o.dataset.color === noteDraft.color ? "true" : "false");
  });

  var actions = el("div", "ex-actions note-actions");
  var save = el("button", "pc-btn", t("save"));
  save.type = "button";
  save.addEventListener("click", async function () {
    if (!noteDraft.title.trim() && !noteDraft.body.trim()) {
      closeNote();
      return;
    }
    save.disabled = true;
    await saveNote(ch.id, isNew ? null : editing);
    render();
  });
  var cancel = el("button", "pc-btn is-ghost", t("cancel"));
  cancel.type = "button";
  cancel.addEventListener("click", closeNote);
  actions.append(save, cancel);
  if (!isNew) {
    var del = el("button", "ex-link is-danger", t("del"));
    del.type = "button";
    del.addEventListener("click", async function () {
      if (!window.confirm(t("confirmDelete"))) return;
      await removeNote(editing);
      render();
    });
    actions.append(del);
  }
  form.append(title, body, colors, actions);
  if (noteError) form.append(el("p", "set-msg", noteError));
  box.append(x, band, form);
  return box;
}
function syncNoteModal(ch) {
  if (!noteOverlay) {
    noteOverlay = el("div", "modal-overlay note-overlay");
    noteOverlay.addEventListener("mousedown", function (e) {
      noteDownOnBackdrop = e.target === noteOverlay;
    });
    noteOverlay.addEventListener("click", function (e) {
      if (e.target === noteOverlay && noteDownOnBackdrop) closeNote(); // a drag that started inside the box must not close it
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && editing) closeNote();
    });
    document.body.append(noteOverlay);
  }
  if (!ch || !editing) {
    noteOverlay.classList.remove("open");
    noteOverlay.textContent = "";
    noteKey = "";
    return;
  }
  var key = [editing, ctx.getLang(), noteError, ch.id].join("|");
  if (key === noteKey && noteOverlay.classList.contains("open")) return; // already showing: keep what is being typed
  noteKey = key;
  noteOverlay.textContent = "";
  noteOverlay.append(noteModalBox(ch));
  noteOverlay.classList.add("open");
  var first = noteOverlay.querySelector(".note-input");
  if (first && !noteDraft.title && !noteDraft.body) setTimeout(function () { first.focus(); }, 0);
}

function notesSection(ch, col) {
  var sec = el("section", "notes-section" + (col ? " is-col" : ""));
  var head = el("div", "notes-head");
  var list = notesOf(ch.id);
  var h = el("h2", "ch-section-title", t("tabNotes"));
  if (list.length) h.append(el("span", "notes-count", String(list.length)));
  var add = el("button", "note-add", "+");
  add.type = "button";
  add.setAttribute("aria-label", t("newNote"));
  add.title = t("newNote");
  add.disabled = !S.notesOk;
  add.addEventListener("click", function () {
    openNoteEditor("new", null);
  });
  head.append(h, add);
  sec.append(head);
  if (!S.notesOk) {
    sec.append(el("p", "set-msg", t("notesFail")));
    return sec;
  }
  var grid = el("div", "note-grid" + (col ? " is-col" : ""));
  list.forEach(function (n, i) {
    grid.append(noteCard(ch, n, i));
  });
  if (!list.length) grid.append(el("p", "note-empty", t("notesHint")));
  sec.append(grid);
  return sec;
}

// the back button stays on screen while the page scrolls; once the page has moved it shrinks to a round arrow
/* The round "back" arrow that follows the scroll. It lives directly under <body> (not inside the page), so no
   parent with a transform / overflow / stacking rule can carry it off screen. It shows once the real back
   button of the current page has scrolled out of view. */
var backTargets = { view: null, list: null }; // { label, fn } for the chapter page / the chapters list
var floatBack = null;
function getFloatBack() {
  if (floatBack) return floatBack;
  floatBack = el("button", "ch-back ch-back-float");
  floatBack.type = "button";
  floatBack.append(icon(ICON_BACK, "ch-back-ico"));
  floatBack.addEventListener("click", function () {
    var tg = floatBack.__target;
    if (tg) tg.fn();
  });
  document.body.append(floatBack);
  return floatBack;
}
function syncBackButton() {
  var fb = getFloatBack();
  var view = $("sChapterView");
  var tabs = $("sChapterTabs");
  var slot = null;
  var target = null;
  if (view && !view.hidden && view.offsetParent) {
    slot = view.querySelector(".ch-back-slot");
    target = backTargets.view;
  } else if (tabs && !tabs.hidden && tabs.offsetParent) {
    slot = tabs;
    target = backTargets.list;
  }
  var on = !!(slot && target && slot.getBoundingClientRect().bottom <= 8);
  if (on) {
    fb.__target = target;
    fb.setAttribute("aria-label", target.label);
    fb.title = target.label;
  }
  fb.classList.toggle("is-on", on);
  fb.tabIndex = on ? 0 : -1;
  if (floatAlgo) {
    var showA = on && algoShow;
    floatAlgo.classList.toggle("is-on", showA);
    floatAlgo.tabIndex = showA ? 0 : -1;
  }
  // wide screens: the back button stays at the top while scrolling and shrinks to its arrow
  var compact = window.scrollY > 24;
  document.querySelectorAll(".ch-back:not(.ch-back-float):not(.ch-algo)").forEach(function (b) {
    b.classList.toggle("is-compact", compact);
  });
}

/* What the middle of the chapter page shows. Exercises first: that is why a student comes. */
function curTab(ch) {
  var tab = tabs[ch.id] || "ex";
  if (tab === "course" && !ch.rappel) tab = "ex";
  return tab;
}

/* The side rail (or the bottom bar on phones): Course / Exercises / Notes buttons exist only inside a chapter */
var RAIL_BTNS = [
  ["rCourse", "course", "tabCourse"],
  ["rEx", "ex", "exercises"],
  ["rNotes", "notes", "tabNotes"],
];
var HOME_BTNS = [
  ["rHome", "home", "navHome"],
  ["rSubjects", "subjects", "subjects"],
];
/* inside a subject the bar offers its three parts: chapters / séries / devoirs */
var phoneNav = window.matchMedia("(max-width: 800px)"); // on phones chapters / séries / devoirs are the tabs inside the page
var SV_BTNS = [
  ["rvCh", "", "tabChapters"],
  ["rvSe", "series", "tabSeries"],
  ["rvDe", "devoirs", "tabDevoirs"],
];
/* where: "home" | "subject" | "chapter". Home / Subjects buttons outside a chapter, Course / Exercises / Notes inside one. */
function syncRail(ch, where) {
  var nav = $("rNav");
  if (!nav) return;
  var inCh = !!ch;
  nav.hidden = false;
  var tab = ch ? curTab(ch) : "";
  HOME_BTNS.forEach(function (b) {
    var btn = $(b[0]);
    if (!btn) return;
    var label = t(b[2]);
    btn.querySelector(".s-rail-label").textContent = label;
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.hidden = !phoneNav.matches && (inCh || where === "subject");
    var on = !inCh && (b[1] === "home" ? where !== "subject" : where === "subject");
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  var rv = readRoute();
  var curView = ch ? viewOf(ch) : rv.v === "series" || rv.v === "devoirs" ? rv.v : "";
  SV_BTNS.forEach(function (b) {
    var btn = $(b[0]);
    if (!btn) return;
    var label = t(b[2]);
    btn.querySelector(".s-rail-label").textContent = label;
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.hidden = phoneNav.matches || (!inCh && where !== "subject");
    var on = (inCh || where === "subject") && b[1] === curView;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  RAIL_BTNS.forEach(function (b) {
    var btn = $(b[0]);
    if (!btn) return;
    var label = t(b[2]);
    btn.querySelector(".s-rail-label").textContent = label;
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.hidden = true; // Course / Exercises / Notes now live in the bar at the bottom of the page
    var on = inCh && tab === b[1];
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.disabled = inCh && b[1] === "course" && !ch.rappel;
  });
  paintDock(ch);
}
/* The bar at the bottom of a chapter: Résumé / Cours / Exercices (/ Notes on narrow screens), and "+ Post-it" on the résumé */
var DOCK_SVG = {
  resume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/></svg>',
  course: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.4C10.4 5.2 8.3 4.6 5.4 4.6H3.5v13.9h1.9c2.9 0 5 .6 6.6 1.8 1.6-1.2 3.7-1.8 6.6-1.8h1.9V4.6h-1.9c-2.9 0-5 .6-6.6 1.8z"/><path d="M12 6.4v13.9"/></svg>',
  ex: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="3.5" width="15" height="17.5" rx="2.5"/><path d="M8.5 9.8l1.7 1.7 3.3-3.6M8.5 15.5h7"/></svg>',
  notes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h8.5l5 5V18a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5z"/><path d="M14.5 3.5v5h5M8 13h8M8 16.5h5"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10.5M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/></svg>',
  add: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
};
/* ---------- download the résumé as A4 pages (print dialog -> "Save as PDF") ----------
   compact (default): the page as on the site (desktop layout, free post-its) scaled to the width of an A4 sheet: 1 or 2 sheets.
   detailed: every "Voir le détail" opened, flowing over as many sheets as needed, post-its under their block. */
function pdfMenu(ch, anchor) {
  var old = document.getElementById("rsPdfMenu");
  if (old) {
    old.remove();
    return;
  }
  var notes = pinnedNotes(ch.id).filter(function (n) {
    return n.title || n.body;
  });
  var box = el("div", "rs-pdfmenu");
  box.id = "rsPdfMenu";
  box.append(el("b", "", t("pdfAsk")));
  var opt = function (label, on) {
    var l = el("label", "rs-pdfmenu-o");
    var c = document.createElement("input");
    c.type = "checkbox";
    c.checked = !!on;
    l.append(c, el("span", "", label));
    box.append(l);
    return c;
  };
  var cNotes = notes.length ? opt(t("pdfNotes") + " (" + notes.length + ")", true) : null;
  var cDet = opt(t("pdfDetails"), false);
  var go = el("button", "rs-pdfmenu-b is-main", t("pdfGo"));
  go.type = "button";
  go.addEventListener("click", function () {
    box.remove();
    document.removeEventListener("pointerdown", close, true);
    printResume(ch, !!(cNotes && cNotes.checked), cDet.checked);
  });
  box.append(go);
  var close = function (e) {
    if (box.contains(e.target) || anchor.contains(e.target)) return;
    box.remove();
    document.removeEventListener("pointerdown", close, true);
  };
  document.addEventListener("pointerdown", close, true);
  document.body.append(box);
}
var RSP_W = 1080; // width of the page as laid out on a wide screen
var RSP_PAGE_W = 718; // A4 minus 10 mm margins, in css px
var RSP_PAGE_H = 1040;
function printNotes(ch) {
  return pinnedNotes(ch.id)
    .filter(function (n) {
      return n.title || n.body;
    })
    .map(function (n) {
      return { id: n.id, title: n.title, body: n.body, color: noteColorOf(n, 0), pin: pinOf(n), updatedAt: n.updatedAt };
    });
}
function printResume(ch, withNotes, detailed) {
  var data = parseResume(ch.resume);
  if (!data) return;
  var lang = ctx.getLang();
  var old = document.getElementById("rsPrint");
  if (old) old.remove();
  var host = el("div", "");
  host.id = "rsPrint";
  host.dir = lang === "ar" ? "rtl" : "ltr";
  var today = "";
  try {
    today = new Date().toLocaleDateString(lang === "ar" ? "ar-TN" : "fr-FR", { day: "numeric", month: "long", year: "numeric" });
  } catch (e) {}
  var title = chapterTitle(ch) || "";
  var head = function (first) {
    var hd = el("div", "rsp-head");
    hd.append(el("span", "rsp-brand", "Classek"), el("span", "rsp-meta", t("s_" + ch.subject)));
    var d = el("div");
    d.append(hd);
    if (first) d.append(el("h1", "rsp-title", title));
    else d.append(el("div", "rsp-title is-sm", title));
    return d;
  };
  var foot = function (k, n) {
    return el("div", "rsp-foot", "Classek · dali-lt.github.io/classek · " + today + (n > 1 ? " · " + (k + 1) + "/" + n : ""));
  };
  var finish = function () {
    var done = function () {
      window.removeEventListener("afterprint", done);
      document.body.classList.remove("rs-printing");
      host.remove();
    };
    window.addEventListener("afterprint", done);
    host.classList.remove("rsp-measure");
    document.body.classList.add("rs-printing");
    var go = function () {
      window.requestAnimationFrame(function () {
        window.print();
      });
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
    else go();
  };

  if (detailed) {
    // flowing version: a table repeats the header and the footer on every sheet
    host.classList.add("rsp-flow");
    var root = renderResume(ch, data, { lang: lang, print: true });
    var table = el("table", "rsp");
    var th = el("thead");
    var thr = el("tr");
    var thc = el("td");
    thc.append(head(true));
    thr.append(thc);
    th.append(thr);
    var tb = el("tbody");
    var tr = el("tr");
    var tc = el("td");
    tc.append(root);
    tr.append(tc);
    tb.append(tr);
    var tf2 = el("tfoot");
    var fr = el("tr");
    var fc = el("td");
    fc.append(foot(0, 1));
    fr.append(fc);
    tf2.append(fr);
    table.append(th, tb, tf2);
    host.append(table);
    document.body.append(host);
    if (withNotes) {
      mountPostits(root, {
        lang: lang,
        stack: true,
        readOnly: true,
        notes: printNotes(ch),
        create: function () {
          return Promise.resolve({});
        },
        update: function () {
          return Promise.resolve();
        },
        remove: function () {
          return Promise.resolve();
        },
      });
    }
    finish();
    return;
  }

  // compact version: lay the page out at desktop width, cut it between blocks into sheets, scale each sheet to the paper
  host.classList.add("rsp-measure");
  var full = renderResume(ch, data, { lang: lang });
  var probe = el("div", "rsp-inner");
  probe.style.width = RSP_W + "px";
  probe.append(full);
  host.append(probe);
  document.body.append(host);
  var kids = Array.prototype.slice.call(full.children);
  var base = full.getBoundingClientRect().top;
  var rects = kids.map(function (k) {
    var r = k.getBoundingClientRect();
    return { top: r.top - base, bottom: r.bottom - base };
  });
  var headH = 74; // real px reserved for the header of a sheet
  var footH = 26;
  var viewH = RSP_PAGE_H - headH - footH;
  var z = RSP_PAGE_W / RSP_W;
  var total = rects.length ? rects[rects.length - 1].bottom : 0;
  var groups = [];
  if (total * z <= viewH) groups = [[0, kids.length]];
  else if (viewH / total >= 0.6) {
    z = viewH / total; // a little too long for one sheet: shrink it a bit rather than start a second one
    groups = [[0, kids.length]];
  } else {
    var avail = viewH / z;
    var start = 0;
    while (start < kids.length) {
      var end = start + 1;
      while (end < kids.length && rects[end].bottom - rects[start].top <= avail) end++;
      groups.push([start, end]);
      start = end;
    }
  }
  var notes = withNotes ? printNotes(ch) : [];
  var nSheets = groups.length;
  host.textContent = "";
  groups.forEach(function (g, k) {
    var sheet = el("section", "rsp-sheet");
    sheet.append(head(k === 0));
    var view = el("div", "rsp-view");
    view.style.height = viewH + "px";
    var inner = el("div", "rsp-inner");
    inner.style.width = RSP_W + "px";
    inner.style.marginInlineStart = Math.max(0, Math.round((RSP_PAGE_W - RSP_W * z) / 2)) + "px";
    var r2 = el("div", full.className);
    for (var m = g[0]; m < g[1]; m++) r2.append(kids[m]);
    inner.append(r2);
    view.append(inner);
    sheet.append(view, foot(k, nSheets));
    host.append(sheet);
    var mine = notes
      .filter(function (n) {
        var b = Math.min(Math.max(0, n.pin.b), kids.length - 1);
        return b >= g[0] && b < g[1];
      })
      .map(function (n) {
        var b = Math.min(Math.max(0, n.pin.b), kids.length - 1);
        return Object.assign({}, n, { pin: { b: b - g[0], x: n.pin.x, y: n.pin.y } });
      });
    if (mine.length) {
      mountPostits(r2, {
        lang: lang,
        free: true,
        once: true,
        readOnly: true,
        notes: mine,
        create: function () {
          return Promise.resolve({});
        },
        update: function () {
          return Promise.resolve();
        },
        remove: function () {
          return Promise.resolve();
        },
      });
    }
    inner.style.transform = "scale(" + z + ")"; // scaled only after the post-its are placed
  });
  finish();
}
function paintDock(ch) {
  var old = document.getElementById("chDock");
  if (old) old.remove();
  document.body.classList.toggle("has-dock", false);
  if (!ch) return;
  var hasRs = !!parseResume(ch.resume);
  var listKind = ch.kind === "serie" || ch.kind === "devoir";
  var prat = ch.kind === "devoir" && ch.session === "pratique";
  var tab = curTab(ch);
  var mode = courseMode[ch.id] || "resume";
  var ar = ctx.getLang() === "ar";
  var items = [];
  if (hasRs) items.push(["resume", ar ? "ملخص" : "Résumé", tab === "course" && mode === "resume"]);
  if (ch.rappel) items.push(["course", t("tabCourse"), tab === "course" && (!hasRs || mode === "full")]);
  items.push(["ex", t("exercises"), tab === "ex"]);
  if (!listKind || prat) items.push(["notes", t("tabNotes"), tab === "notes"]);
  if (items.length < 2) return;
  var dock = el("div", "ch-dock");
  dock.id = "chDock";
  var pill = el("nav", "ch-dock-pill");
  pill.setAttribute("aria-label", t("tabCourse") + " / " + t("exercises"));
  items.forEach(function (x) {
    var b = el("button", "ch-dock-btn" + (x[2] ? " is-on" : ""));
    b.type = "button";
    b.setAttribute("aria-pressed", x[2] ? "true" : "false");
    var ic = el("span", "ch-dock-ico");
    ic.innerHTML = DOCK_SVG[x[0]]; // static, trusted SVG
    b.append(ic, el("span", "ch-dock-lab", x[1]));
    b.addEventListener("click", function () {
      if (x[0] === "resume" || x[0] === "course") courseMode[ch.id] = x[0] === "resume" ? "resume" : "full";
      var want = x[0] === "resume" || x[0] === "course" ? "course" : x[0];
      if (want === tab && (x[0] === "ex" || x[0] === "notes")) return;
      if (want === tab) {
        render();
        window.scrollTo(0, 0);
        return;
      }
      pickTab(want);
    });
    pill.append(b);
  });
  dock.append(pill);
  if (hasRs && tab === "course" && mode === "resume" && !listKind) {
    var add = el("button", "ch-dock-add");
    add.type = "button";
    var lab = ar ? "ملاحظة" : "Post-it";
    add.setAttribute("aria-label", lab);
    add.title = lab;
    var ai = el("span", "ch-dock-ico");
    ai.innerHTML = DOCK_SVG.add;
    add.append(ai, el("span", "ch-dock-lab", lab));
    add.addEventListener("click", function () {
      if (pinMount) pinMount.add();
    });
    dock.append(add);
    var dl = el("button", "ch-dock-add ch-dock-dl");
    dl.type = "button";
    var dlab = t("pdfBtn");
    dl.setAttribute("aria-label", t("pdfAsk"));
    dl.title = t("pdfAsk");
    var di = el("span", "ch-dock-ico");
    di.innerHTML = DOCK_SVG.dl;
    dl.append(di, el("span", "ch-dock-lab", dlab));
    dl.addEventListener("click", function () {
      pdfMenu(ch, dl);
    });
    dock.append(dl);
  }
  document.body.append(dock);
  document.body.classList.add("has-dock");
}
function currentChapter() {
  var id = readRoute().c;
  if (!id) return null;
  return findChapter(id);
}
function pickTab(tab) {
  var ch = currentChapter();
  if (!ch) return;
  tabs[ch.id] = tab;
  placeHoldY = null;
  if (tab === "ex") autoScrolled[ch.id] = false; // coming back to the exercises: jump to the current one again
  placeHoldY = null;
  render();
  window.scrollTo(0, 0);
  placeSave(true);
}

/* "Ton parcours": the exercises of the chapter as numbered circles on a winding line (same look as the series ladder) */
var EX_LEVEL = { easy: "d_easy", medium: "d_medium", bac: "d_bac" };
function exParcours(ch, exs, selIdx, curId) {
  var st = statusOf(ch.id);
  var total = exs.length;
  var done = exs.filter(function (e) {
    return st[e.id];
  }).length;
  var curIdx = exs.findIndex(function (e) {
    return e.id === curId;
  });
  var card = el("section", "ex-parcours");
  var top = el("div", "ex-parcours-top");
  var txt = el("div", "ex-parcours-text");
  txt.append(
    el("h3", "", t("exPathTitle")),
    el("p", "", curId ? tf("exPathLine", { done: done, total: total, n: curIdx + 1 }) : tf("exPathAll", { done: done, total: total })),
  );
  top.append(txt);
  var map = el("div", "ex-map");
  card.append(top, map);

  var NS = "http://www.w3.org/2000/svg";
  var lastW = 0;
  var draw = function () {
    if (!map.isConnected) return;
    var W = map.clientWidth;
    if (!W || W === lastW) return;
    lastW = W;
    var size = W < 560 ? 46 : 58;
    var perRow = Math.min(total, Math.max(3, Math.floor(W / (size + 28)))); // few exercises: spread over the whole width
    var dy = size * 0.85;
    var rowH = size + dy + 22 + (W < 560 ? 44 : 50); // room for the level name and the note under each circle
    var rows = Math.ceil(total / perRow);
    var step = W / perRow;
    var pts = exs.map(function (e, k) {
      var r = Math.floor(k / perRow);
      var j = k % perRow;
      var col = r % 2 ? perRow - 1 - j : j; // snake: the second row runs the other way
      return { x: (col + 0.5) * step, y: size / 2 + 6 + r * rowH + (k % 2 ? dy : 0), r: r };
    });
    map.textContent = "";
    map.style.height = rows * rowH + 8 + "px";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "ex-map-line");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", "0 0 " + W + " " + (rows * rowH + 8));
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i];
      var b = pts[i + 1];
      var d;
      if (b.r !== a.r) {
        var out = (a.x > W / 2 ? 1 : -1) * Math.min(36, W * 0.1);
        d = "M" + a.x + " " + a.y + " C " + (a.x + out * 1.6) + " " + (a.y + 10) + ", " + (b.x + out * 1.6) + " " + (b.y - 10) + ", " + b.x + " " + b.y;
      } else {
        var dir = b.y > a.y ? 1 : -1;
        var amp = size * 0.55;
        d = "M" + a.x + " " + a.y + " C " + (a.x + (b.x - a.x) * 0.9) + " " + (a.y - dir * amp) + ", " + (a.x + (b.x - a.x) * 0.1) + " " + (b.y + dir * amp) + ", " + b.x + " " + b.y;
      }
      var path = document.createElementNS(NS, "path");
      path.setAttribute("d", d);
      path.setAttribute("class", "ex-map-seg" + (st[exs[i].id] ? " is-on" : ""));
      svg.append(path);
    }
    map.append(svg);
    exs.forEach(function (e, k) {
      var diff = e.difficulty === "bac" || e.difficulty === "medium" ? e.difficulty : "easy";
      var s2 = st[e.id];
      var lockedE = !s2 && !!curId && curId !== e.id && !(ch && ch.kind === "serie");
      var n = el("button", "ex-node d-" + diff + (s2 ? " is-" + s2 : "") + (lockedE ? " is-locked" : "") + (e.id === curId ? " is-cur" : "") + (k === selIdx ? " is-sel" : ""));
      n.type = "button";
      n.style.width = n.style.height = size + "px";
      n.style.left = pts[k].x + "px";
      n.style.top = pts[k].y + "px";
      n.style.fontSize = Math.round(size * 0.34) + "px";
      n.setAttribute("aria-label", tf("exPathOpen", { n: k + 1 }) + " · " + t(EX_LEVEL[diff]) + (s2 ? " · " + t(s2) : ""));
      if (k === selIdx) n.setAttribute("aria-current", "true");
      if (s2 === "done") n.innerHTML = ICON_CHECK_PIN;
      else if (s2 === "mid") n.innerHTML = ICON_WARN_PIN;
      else if (s2 === "review") n.innerHTML = ICON_X_PIN;
      else n.textContent = (k < 9 ? "0" : "") + (k + 1);
      if (lockedE) n.disabled = true;
      else
        n.addEventListener("click", function () {
          if (k === selIdx) return;
          openEx[ch.id] = e.id;
          render();
        });
      map.append(n);
      var lab = el("div", "ex-lab");
      lab.style.left = pts[k].x + "px";
      lab.style.top = pts[k].y + size / 2 + 7 + "px";
      var note = lockedE ? "exNoteLocked" : s2 === "done" ? "exNoteDone" : s2 === "mid" ? "exNoteMid" : s2 === "review" ? "exNoteReview" : e.id === curId ? "exNoteHere" : "exNoteNext";
      lab.append(el("b", "", t(EX_LEVEL[diff])), el("span", "ex-tag " + (lockedE ? "is-locked" : s2 ? "is-" + s2 : e.id === curId ? "is-here" : ""), t(note)));
      map.append(lab);
    });
  };
  window.requestAnimationFrame(draw);
  if (window.ResizeObserver) new ResizeObserver(draw).observe(map);
  return card;
}

/* ---------------- devoir: the subject on white A4 sheets (like a PDF viewer), in a box of fixed height ---------------- */
var ICON_PP_EDIT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
var ICON_PP_PRINT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';
var ppZoom = 1;
// the official header of an exam paper (république, ministère, épreuve, section, coefficient, durée)
function examHeadBox(h) {
  var w = el("div", "pp-exam");
  var left = el("div", "pp-exam-l");
  (h.left || []).forEach(function (x) {
    left.append(el("div", "", x));
  });
  var right = el("div", "pp-exam-r");
  (h.right || []).forEach(function (row) {
    var r = el("div", "pp-exam-row");
    (Array.isArray(row) ? row : row.cells || []).forEach(function (c) { // a row is a list, or { cells: [...] } once saved in Firestore
      var d = el("div", "pp-exam-c");
      c.split("<br>").forEach(function (part, k) {
        if (k) d.append(document.createElement("br"));
        inline(d, part);
      });
      r.append(d);
    });
    right.append(r);
  });
  w.append(left, right);
  return w;
}
/* the official header of an exam paper, drawn from the devoir's own fields (nothing to type twice):
   year, session, subject, hours, and the optional coef / epreuve / section. "examHead" adds the candidate box under it. */
var FLAG_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#e70013"/><circle cx="24" cy="24" r="13.5" fill="#fff"/><circle cx="22.2" cy="24" r="8.6" fill="#e70013"/><circle cx="24.8" cy="24" r="6.9" fill="#fff"/><polygon fill="#e70013" points="25.20,20.40 26.05,22.83 28.62,22.89 26.58,24.45 27.32,26.91 25.20,25.45 23.08,26.91 23.82,24.45 21.78,22.89 24.35,22.83"/></svg>';
var EPREUVE_OF = { prog: "Algorithmique et Programmation", sti: "Systèmes et Technologies de l’Informatique" };
function hoursText(h) {
  var n = Number(h);
  if (!n) return "—";
  var hh = Math.floor(n);
  var mm = Math.round((n - hh) * 60);
  return hh + "h" + (mm ? " " + mm + "mn" : "");
}
function officialHead(ch) {
  var w = el("div", "pp-off");
  var l = el("div", "pp-off-l");
  var fl = el("span", "pp-off-flag");
  fl.innerHTML = FLAG_SVG; // static, trusted SVG
  l.append(fl, el("b", "", "RÉPUBLIQUE TUNISIENNE"), el("span", "", "MINISTÈRE DE L’ÉDUCATION"));
  var grid = el("div", "pp-off-grid");
  var cell = function (label, val) {
    var c = el("div", "pp-off-c");
    c.append(el("small", "", label), el("b", "", val));
    return c;
  };
  grid.append(
    cell("Épreuve", ch.epreuve || EPREUVE_OF[ch.subject] || t("s_" + ch.subject)),
    cell("Section", ch.section || "Sciences de l’informatique"),
    cell("Durée", hoursText(ch.hours)),
    cell("Coefficient", ch.coef != null && ch.coef !== "" ? String(ch.coef) : "—")
  );
  var r = el("div", "pp-off-r");
  var yr = ch.year || (/\b(20\d\d)\b/.exec((ch.sheetHeader || "") + " " + titleOf(ch)) || [])[1];
  var sess = ch.session === "pratique" ? "Épreuve pratique" : ch.session === "controle" ? "Session de contrôle" : "Session principale";
  r.append(el("span", "pp-off-sess", sess));
  if (yr) r.append(el("b", "pp-off-year", String(yr)));
  w.append(l, el("div", "pp-off-top", "EXAMEN DU BACCALAURÉAT"), grid, r);
  return w;
}
// the box the candidate fills in (name, birth, registration number, series) and the mark
function candidateBox(ch) {
  var w = el("div", "pp-cand");
  var line = function (label, boxes) {
    var p = el("p", "pp-cand-line");
    p.append(el("span", "", label));
    if (boxes) {
      var bx = el("span", "pp-cand-boxes");
      for (var k = 0; k < boxes; k++) bx.append(el("i", ""));
      p.append(bx);
    } else p.append(el("i", "pp-cand-fill"));
    return p;
  };
  var a = el("div", "pp-cand-c");
  a.append(line("Nom et Prénom :"), line("Date et lieu de naissance :"));
  var b = el("div", "pp-cand-c");
  b.append(line("N° d’inscription :", 7), line("Série :"));
  var n = el("div", "pp-cand-note");
  n.append(el("small", "", "Note"), el("b", "", "/ " + (ch.points || 20)));
  w.append(a, b, n);
  return w;
}
// the old paper head typed at the top of sheet 1 (the table "EXAMEN DU BACCALAURÉAT… RÉPUBLIQUE… Durée… Coefficient…", the empty
// "N° d’inscription" line) is dropped when the header above is drawn by the site, and "Le sujet comporte…" is centered
function stripPaperHead(src, withCandidate) {
  var lines = String(src || "").replace(/\r/g, "").split("\n");
  var i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  var j = i;
  while (j < lines.length && /^\s*\|/.test(lines[j])) j++;
  if (j > i && /EXAMEN DU BACCALAUR/i.test(lines.slice(i, j).join(" "))) lines = lines.slice(j);
  var out = lines.join("\n");
  if (withCandidate) out = out.replace(/^[ \t]*N°\s*d['’]inscription\s*:[\s☐□▢_.…-]*$/im, "");
  return out.replace(/^([ \t]*)(?!\[\[center\]\])([*_]*Le sujet comporte[^\n]*)$/im, "$1[[center]] $2");
}
// the name of the site on the sheets: its logo, not a word
function siteLogo() {
  var i = document.createElement("img");
  i.className = "pp-logo";
  i.src = "Images/logo-wordmark.svg";
  i.alt = "Classek";
  i.decoding = "async";
  return i;
}
// the head of every sheet: the logo on one side; on the other the year, the kind of paper and the subject
function sheetHead(ch) {
  var h = el("div", "pp-sh");
  h.append(siteLogo());
  var r = el("div", "pp-sh-r");
  var yr = ch.year || (/\b(20\d\d)\b/.exec((ch.sheetHeader || "") + " " + titleOf(ch)) || [])[1]; // else the year written in the title
  if (yr) r.append(el("b", "pp-sh-year", String(yr)));
  var kind = ch.session === "pratique" ? "shPrat" : ch.session === "controle" ? "shControl" : "shMain";
  r.append(el("span", "pp-sh-pill", t(kind)), el("span", "pp-sh-pill is-sub", ch.subject === "sti" ? "STI" : t("s_" + ch.subject)));
  h.append(r);
  return h;
}
// the sheets of a devoir written page by page (field "sheets"), put in a container
function fillSheets(ch, box, title) {
  box.textContent = "";
  var n = ch.sheets.length;
  ch.sheets.forEach(function (src, k) {
    var sh = el("div", "pp-sheet is-flow");
    sh.append(sheetHead(ch));
    var official = k === 0 && (ch.examHead || ch.officialHead);
    if (official) {
      sh.append(officialHead(ch));
      if (ch.examHead) sh.append(candidateBox(ch));
    }
    sh.append(md(official ? stripPaperHead(src, !!ch.examHead) : src, { rich: true, noRun: true, figures: ch.figures }));
    sh.append(el("div", "pp-foot", tf("ppPageOf", { n: k + 1, total: n })));
    box.append(sh);
  });
}
// the free editor of a devoir: empty, with the subject on the side
function openFreeEditor(ch, title) {
  var prat = ch.session === "pratique";
  if (!prat) {
    openPlayground({ code: "", title: title || "", tone: "bac" });
    return;
  }
  if (ch.subject === "prog") {
    openPyExam(ch, title); // Programmation: Python files, not a web page
    return;
  }
  // a practical exam: the files of the exam (index.html, mesStyles.css, mesControles.js, and the ones the student makes), kept in this browser,
  // the subject (the sheets themselves) | the result on the side
  var key = "cl.dvFiles." + ch.id;
  var saved = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(key) || "{}") || {};
  } catch (e) {}
  if (typeof saved["#fs"] !== "string" && typeof saved["index.html"] === "string") {
    // saved by name before the explorer: 0 = index.html, 1 = mesStyles.css, 2 = mesControles.js
    saved["0"] = saved["index.html"];
    if (typeof saved["mesStyles.css"] === "string") saved["1"] = saved["mesStyles.css"];
    if (typeof saved["mesControles.js"] === "string") saved["2"] = saved["mesControles.js"];
  }
  var fsm = fsParse(typeof saved["#fs"] === "string" ? saved["#fs"] : "", ["mesStyles.css", "mesControles.js"]);
  var persist = function () {
    try {
      window.localStorage.setItem(key, JSON.stringify(saved));
    } catch (e) {}
    workTouch(ch.id);
  };
  var fileList = [{ id: 0, name: "index.html", lang: "html", value: typeof saved["0"] === "string" ? saved["0"] : "" }].concat(
    fsm.files.map(function (f) {
      return { id: f.id, name: f.path, lang: langOfName(f.path), value: typeof saved[String(f.id)] === "string" ? saved[String(f.id)] : "" };
    })
  );
  openPlayground({
    files: fileList,
    fs: fsClone(fsm),
    mediaScope: "dv:" + ch.id,
    dbScope: "dv:" + ch.id,
    workId: ch.id,
    title: title || "",
    tone: "bac",
    sheetsOf: ch.sheets ? ch : null,
    timer: dvTimer(ch),
    rich: !!(ch.paper || ch.sheets),
    figures: ch.figures,
    statement: ch.sheets ? "" : ch.paper || "",
    onChange: function (v, id) {
      saved[String(id)] = v;
      persist();
    },
    onStructure: function (evt) {
      fsApply(fsm, evt);
      if (evt.t === "del")
        evt.ids.forEach(function (id) {
          delete saved[String(id)];
        });
      saved["#fs"] = fsToDraft(fsm);
      persist();
    },
  });
}
// the result of a Python run: the PyQt5 window(s) on top, the console (print, errors) below
function pyPanel() {
  var wrap = el("div", "live-frame pg-win pyres");
  var bar = el("div", "live-bar pg-bar");
  bar.append(dots());
  var url = el("span", "live-url");
  url.append(el("i", "live-dot"), document.createTextNode("Python · PyQt5"));
  var rerun = el("button", "live-reload", "▶");
  rerun.type = "button";
  rerun.title = t("pyRunTitle");
  rerun.setAttribute("aria-label", t("pyRunTitle"));
  bar.append(url, rerun);
  var host = el("div", "pyres-host");
  host.append(el("p", "live-empty", t("pyEmpty")));
  var out = el("pre", "pyres-out");
  out.setAttribute("aria-live", "polite");
  out.setAttribute("aria-label", t("pyConsole"));
  out.setAttribute("dir", "ltr");
  wrap.append(bar, host, out);
  function write(text, kind) {
    out.append(el("span", kind ? "is-" + kind : "", text));
    out.scrollTop = out.scrollHeight;
  }
  return {
    wrap: wrap,
    host: host,
    rerun: rerun,
    clear: function () {
      out.textContent = "";
    },
    write: function (text, isErr) {
      write(text, isErr ? "err" : "");
    },
    info: function (text) {
      write(text + "\n", "info");
    },
  };
}
// the part every Qt program repeats (the exam uses PyQt5: exec_, not exec)
function pySkeleton(ui) {
  return [
    "import sys",
    "from PyQt5.QtWidgets import QApplication",
    "from PyQt5.uic import loadUi",
    "",
    "# 1. Fonction (slot) exécutée lors d'un clic",
    "def action_bouton():",
    "    texte = fenetre.zone_texte.text()  # lire le texte d'un QLineEdit",
    '    fenetre.label_resultat.setText("Bonjour " + texte)  # afficher dans un QLabel',
    "",
    "# 2. Initialisation de l'application",
    "app = QApplication(sys.argv)",
    "",
    "# 3. Chargement de l'interface créée avec Qt Designer",
    'fenetre = loadUi("' + ui + '")',
    "",
    "# 4. Connexion des événements (signal -> slot)",
    "fenetre.mon_bouton.clicked.connect(action_bouton)",
    "",
    "# 5. Affichage et boucle principale",
    "fenetre.show()",
    "sys.exit(app.exec_())",
    "",
  ].join("\n");
}
function pySkeletonClass(ui) {
  return [
    "import sys",
    "from PyQt5.QtWidgets import QApplication, QMainWindow",
    "from PyQt5 import uic",
    "",
    "class MaFenetre(QMainWindow):",
    "    def __init__(self):",
    "        super().__init__()",
    "        # chargement du fichier .ui dans cette classe",
    '        uic.loadUi("' + ui + '", self)',
    "        # connexion du bouton (objectName défini dans Qt Designer)",
    "        self.mon_bouton.clicked.connect(self.action_bouton)",
    "",
    "    def action_bouton(self):",
    "        texte = self.zone_texte.text()",
    '        self.label_resultat.setText("Bonjour " + texte)',
    "",
    'if __name__ == "__main__":',
    "    app = QApplication(sys.argv)",
    "    fenetre = MaFenetre()",
    "    fenetre.show()",
    "    sys.exit(app.exec_())",
    "",
  ].join("\n");
}
function pyInsertButton(ta, label, title, code) {
  var btn = el("button", "ex-tool is-reindent is-skel", "⟨/⟩ " + label);
  btn.type = "button";
  btn.title = title;
  btn.setAttribute("aria-label", title);
  btn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
  });
  btn.addEventListener("click", function () {
    ta.focus();
    if (!ta.value.trim()) ta.setSelectionRange(0, ta.value.length); // an empty file: the skeleton fills it; otherwise it goes at the cursor
    editText(ta, code);
  });
  return btn;
}
// a practical exam of Programmation: the work is Python files (no HTML/CSS/JS tabs, no page to show), kept in this browser like the web exams.
// The files come from the devoir (field "pyFiles": ["Consultation.py", "Evaluation.py"]); without it, one main.py.
function openPyExam(ch, title) {
  var key = "cl.dvFiles." + ch.id; // same place as the web exams, so it follows the student from one device to another
  var saved = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(key) || "{}") || {};
  } catch (e) {}
  var names = (Array.isArray(ch.pyFiles) ? ch.pyFiles : [])
    .filter(function (n) {
      return typeof n === "string" && /^[A-Za-z0-9_.-]{1,40}$/.test(n);
    })
    .slice(0, 6);
  if (!names.length) names = ["main.py"];
  // the interface is drawn in the Designer and saved in a .ui file: there is always one
  if (!names.some(function (n) { return /\.ui$/i.test(n); }) && names.length < 6) names.push("interface.ui");
  var fileList = names.map(function (n, i) {
    // "py0", "py1"... : never the slots of the old HTML editor ("0", "1"...), so no HTML shows up as Python
    return { id: i, name: n, lang: "python", value: typeof saved["py" + i] === "string" ? saved["py" + i] : "" };
  });
  var panel = pyPanel();
  var running = false;
  var onRun = function (files, main) {
    if (running) return;
    running = true;
    panel.clear();
    panel.host.replaceChildren();
    panel.info("▶ " + main);
    import("./pyrun.js?v=1")
      .then(function (m) {
        return m.runPython({
          files: files,
          main: main,
          host: panel.host,
          onOut: panel.write,
          setStatus: function (k) {
            panel.info(t(k === "loadPython" ? "pyLoading" : k));
          },
        });
      })
      .catch(function (e) {
        panel.write(String((e && e.message) || e) + "\n", true);
      })
      .then(function () {
        running = false;
      });
  };
  openPlayground({
    files: fileList,
    py: true,
    pyPanel: panel,
    onRun: onRun,
    workId: ch.id,
    title: title || "",
    tone: "bac",
    sheetsOf: ch.sheets ? ch : null,
    timer: dvTimer(ch),
    rich: !!(ch.paper || ch.sheets),
    figures: ch.figures,
    statement: ch.sheets ? "" : ch.paper || "",
    onChange: function (v, id) {
      saved["py" + id] = v;
      try {
        window.localStorage.setItem(key, JSON.stringify(saved));
      } catch (e) {}
      workTouch(ch.id);
    },
  });
}
function clock(sec) {
  sec = Math.max(0, Math.round(sec));
  var h = Math.floor(sec / 3600);
  var m = Math.floor((sec % 3600) / 60);
  var x = sec % 60;
  return h + ":" + (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x;
}
// the timer of a devoir, kept in this browser (the page and the editor read the same one)
function dvTimer(ch) {
  var key = "cl.dvTimer." + ch.id;
  var total = Math.round((ch.hours || 2) * 3600);
  return {
    total: total,
    end: function () {
      try {
        var v = parseInt(window.localStorage.getItem(key), 10);
        return v > 0 ? v : 0;
      } catch (e) {
        return 0;
      }
    },
    set: function (v) {
      try {
        if (v) window.localStorage.setItem(key, String(v));
        else window.localStorage.removeItem(key);
      } catch (e) {}
      window.dispatchEvent(new CustomEvent("cl-dvtimer", { detail: ch.id }));
    },
    left: function () {
      var e = this.end();
      return e ? Math.ceil((e - Date.now()) / 1000) : total;
    },
    // "train" (default: no timer, the student opens the correction when done) or "bac" (the exam timer, the correction waits for it)
    mode: function () {
      try {
        return window.localStorage.getItem("cl.dvMode." + ch.id) === "bac" ? "bac" : "train";
      } catch (e) {
        return "train";
      }
    },
    setMode: function (m) {
      try {
        window.localStorage.setItem("cl.dvMode." + ch.id, m === "bac" ? "bac" : "train");
      } catch (e) {}
      window.dispatchEvent(new CustomEvent("cl-dvtimer", { detail: ch.id }));
    },
    done: function () {
      try {
        return window.localStorage.getItem("cl.dvDone." + ch.id) === "1";
      } catch (e) {
        return false;
      }
    },
    setDone: function (v) {
      try {
        if (v) window.localStorage.setItem("cl.dvDone." + ch.id, "1");
        else window.localStorage.removeItem("cl.dvDone." + ch.id);
      } catch (e) {}
      window.dispatchEvent(new CustomEvent("cl-dvtimer", { detail: ch.id }));
    },
  };
}
// under the paper of a practical exam: how to work, the timer, and the correction once the time is over
function practiceRun(ch, exs, corrOut) {
  var title = ctx.getLang() === "ar" && ch.title_ar ? ch.title_ar : ch.title;
  var tm = dvTimer(ch);
  var total = tm.total;
  var wrap = el("section", "pp-run");
  var read = function () {
    return tm.end();
  };
  var write = function (v) {
    tm.set(v);
  };
  var onEv = function (e) {
    if (!document.body.contains(wrap)) return window.removeEventListener("cl-dvtimer", onEv);
    if (e.detail === ch.id) paint();
  };
  window.addEventListener("cl-dvtimer", onEv);
  var timer = null;
  function stop() {
    if (timer) window.clearInterval(timer);
    timer = null;
  }
  // the two ways to work: training (no timer) or the exam timer; the choice is remembered for this devoir
  function modeSwitch(started) {
    var card = el("div", "pp-wiz");
    var step = el("div", "pp-wiz-step", tf("ppStep", { n: started ? 2 : 1 }));
    var prog = el("div", "pp-wiz-prog");
    var fill = el("i");
    fill.style.width = started ? "100%" : "50%";
    prog.append(fill);
    var sw = el("div", "pp-mode");
    sw.setAttribute("role", "group");
    var cur = tm.mode();
    var ICO_TRAIN = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 13h4"/></svg>';
    var ICO_BAC = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="7"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5"/></svg>';
    var opts = [
      ["train", t("ppModeTrain"), t("ppModeTrainSub"), ICO_TRAIN],
      ["bac", t("ppModeBac"), clock(total), ICO_BAC],
    ];
    opts.forEach(function (o) {
      var on = cur === o[0];
      var b = el("button", "pp-mode-b" + (on ? " is-on" : ""));
      b.type = "button";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      var ic = el("span", "pp-mode-ico");
      ic.innerHTML = o[3]; // static, trusted SVG
      b.append(ic, el("b", "", o[1]), el("small", "", o[2]));
      b.addEventListener("click", function () {
        if (cur !== o[0]) tm.setMode(o[0]);
      });
      sw.append(b);
    });
    card.append(step, prog, el("h3", "pp-wiz-title", t("ppWizTitle")), sw);
    return card;
  }
  function paint() {
    stop();
    wrap.textContent = "";
    if (corrOut) corrOut.textContent = "";
    var train = tm.mode() === "train";
    var end = read();
    var left = end ? Math.ceil((end - Date.now()) / 1000) : total;
    // the note: words only (the editor button is in the toolbar of the sheet)
    var note = el("div", "pp-run-note");
    var noteRow = el("div", "pp-run-text");
    noteRow.append(el("span", "pp-run-ico", "!"), el("p", "", t(train ? "ppRunNoteTrain" : "ppRunNote")));
    note.append(noteRow);
    wrap.append(note, modeSwitch(!!end || tm.done()));
    if (train) {
      if (tm.done()) {
        (corrOut || wrap).append(correction(true));
        return;
      }
      var trow = el("div", "pp-run-row");
      var fin = el("button", "pp-done-btn", t("ppDoneBtn"));
      fin.type = "button";
      fin.addEventListener("click", function () {
        tm.setDone(true);
      });
      trow.append(fin);
      wrap.append(trow);
      return;
    }
    if (end && left <= 0) {
      (corrOut || wrap).append(correction(false));
      return;
    }
    var row = el("div", "pp-run-row");
    if (!end) {
      var go = el("button");
      go.type = "button";
      go.addEventListener("click", function () {
        write(Date.now() + total * 1000);
        paint();
      });
      var ga = timerAlert(go);
      go.append(el("span", "", tf("ppStart", { t: clock(total) })));
      row.append(ga);
    } else {
      var lab = el("span", "pp-timer-lab", t("ppLeft"));
      var big = el("b", "pp-timer-t", clock(left));
      var halt = el("button", "pp-timer-stop", t("ppStop"));
      halt.type = "button";
      halt.addEventListener("click", function () {
        write(0);
        paint();
      });
      row.append(lab, big, halt);
      timer = window.setInterval(function () {
        if (!document.body.contains(wrap)) return stop();
        var l = Math.ceil((read() - Date.now()) / 1000);
        if (l <= 0) return paint();
        big.textContent = clock(l);
      }, 500);
    }
    wrap.append(row);
  }
  function correction(train) {
    var box = el("div", "pp-corr-box");
    var head = el("div", "pp-corr-head");
    head.append(el("h3", "", t("ppCorrTitle")), el("p", "", t(train ? "ppTrainDone" : "ppTimeUp")));
    var again = el("button", "pp-timer-stop", t("ppRestart"));
    again.type = "button";
    again.addEventListener("click", function () {
      if (train) return tm.setDone(false);
      write(0);
      paint();
    });
    head.append(again);
    box.append(head);
    exs.forEach(function (e) {
      var part = el("div", "pp-corr-part");
      part.append(el("h4", "", e.label || e.statement || e.id));
      var body = el("div", "pp-corr-body", "…");
      part.append(body);
      box.append(part);
      loadSolution(ch.id, e.id).then(function () {
        var txt = solutions[ch.id + "/" + e.id];
        body.textContent = "";
        if (txt) body.append(md(txt, { noRun: true }));
      });
    });
    return box;
  }
  paint();
  return wrap;
}
function paperPart(ch, exs) {
  var title = ctx.getLang() === "ar" && ch.title_ar ? ch.title_ar : ch.title;
  var box = el("section", "pp-box");
  var bar = el("div", "pp-bar");
  bar.append(el("h3", "pp-title", t("ppSheet")));
  if (ch.hours) bar.append(el("span", "pp-chip", ch.hours + " h"));
  if (ch.points) bar.append(el("span", "pp-chip", ch.points + " pts"));
  bar.append(el("span", "pp-sp"));
  var pageLab = el("span", "pp-page");
  function tb(label, text, svg) {
    var b = el("button", "pp-tb");
    b.type = "button";
    b.title = label;
    b.setAttribute("aria-label", label);
    if (svg) b.innerHTML = svg; // static, trusted SVG
    else b.textContent = text;
    return b;
  }
  var zOut = tb(t("ppZoomOut"), "−");
  var zIn = tb(t("ppZoomIn"), "+");
  var pr = tb(t("ppPrint"), "", ICON_PP_PRINT);
  var ed = editorButton();
  ed.addEventListener("click", function () {
    openFreeEditor(ch, title);
  });
  bar.append(pageLab, zOut, zIn, pr);
  if (ch.session === "pratique") bar.append(ed); // a theory paper is answered in the fields on the right: no editor

  var view = el("div", "pp-view");
  view.tabIndex = 0;
  var pages = el("div", "pp-pages");
  view.append(pages);
  box.append(bar, view);

  var head = el("div", "pp-head");
  var row = function (cells) {
    var r = el("div", "pp-hrow");
    cells.forEach(function (c) {
      r.append(el("span", c[1] || "", c[0]));
    });
    return r;
  };
  head.append(
    row([[t("s_" + ch.subject).toUpperCase()], [(ch.session === "pratique" ? "ÉPREUVE PRATIQUE" : ch.session === "controle" ? "DEVOIR DE CONTRÔLE" : "EXAMEN · SESSION PRINCIPALE") + (ch.year ? " " + ch.year : "")]]),
    row([[title || "", "pp-hwide"]]),
    row([[ch.points ? tf("ppPoints", { p: ch.points }) : ""], [ch.hours ? tf("ppHours", { h: ch.hours }) : ""]])
  );
  var blocks = [head];
  if (ch.paper) {
    // the printed subject comes from the file (field "paper"): every title, list, table and code block is a block that flows on the sheets
    Array.prototype.slice.call(md(ch.paper, { rich: true, noRun: true }).children).forEach(function (c) {
      var w = el("div", "ch-content");
      w.append(c);
      blocks.push(w);
    });
  } else {
    exs.forEach(function (e) {
      var b = md(e.statement);
      b.classList.add("pp-ex");
      blocks.push(b);
    });
  }
  var total = 1;
  var fixedSheets = Array.isArray(ch.sheets) && ch.sheets.length;
  function sheet() {
    var sh = el("div", "pp-sheet");
    sh.append(sheetHead(ch));
    pages.append(sh);
    return sh;
  }
  function paginate() {
    if (fixedSheets) {
      // the subject is written page by page, like the printed paper (field "sheets")
      fillSheets(ch, pages, title);
      return paintPage();
    }
    pages.textContent = "";
    var cur = sheet();
    blocks.forEach(function (b) {
      cur.append(b);
      if (cur.scrollHeight > cur.clientHeight + 1 && cur.children.length > 2) {
        cur.removeChild(b);
        cur = sheet();
        cur.append(b);
      }
    });
    var all = pages.querySelectorAll(".pp-sheet");
    total = all.length;
    all.forEach(function (sh, i) {
      sh.append(el("div", "pp-pn", i + 1 + " / " + total));
    });
    paintPage();
  }
  function paintPage() {
    var sheets = pages.querySelectorAll(".pp-sheet");
    var n = 1;
    var mid = view.scrollTop + view.clientHeight / 3;
    sheets.forEach(function (sh, i) {
      if (sh.offsetTop - pages.offsetTop <= mid) n = i + 1;
    });
    pageLab.textContent = tf("ppPage", { n: n, total: sheets.length || 1 });
  }
  view.addEventListener("scroll", paintPage, { passive: true });
  function applyZoom() {
    var fit = Math.min(1, Math.max(0.3, (view.clientWidth - 24) / 680)); // narrow screens: the sheet shrinks to the width
    pages.style.setProperty("--pz", String(Math.round(fit * ppZoom * 100) / 100));
  }
  function zoom(d) {
    ppZoom = Math.max(0.6, Math.min(1.6, Math.round((ppZoom + d) * 10) / 10));
    applyZoom();
  }
  if (window.ResizeObserver) new ResizeObserver(applyZoom).observe(view);
  applyZoom();
  zOut.addEventListener("click", function () {
    zoom(-0.1);
  });
  zIn.addEventListener("click", function () {
    zoom(0.1);
  });
  pr.addEventListener("click", function () {
    document.body.classList.add("pp-printing");
    // one sheet = one A4 page with no browser margin (phone or computer): the margin of the sheet is its own padding
    var pgStyle = document.createElement("style");
    pgStyle.textContent = "@page { size: A4; margin: 0; }";
    document.head.append(pgStyle);
    var done = function () {
      document.body.classList.remove("pp-printing");
      pgStyle.remove();
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
  });
  // the sheets are cut after they are in the page (their height is measured)
  window.requestAnimationFrame(function () {
    paginate();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(paginate);
  });
  return box;
}


/* ---- theory devoir: the answers panel (a field per question: dropdown, checkboxes, true/false, short text, code) ---- */
var dvPane = {}; // chapterId -> "task" | "mine" (phones and narrow screens show one pane at a time)
function dvAnsRead(chId) {
  try {
    return JSON.parse(window.localStorage.getItem("cl.dvAns." + chId) || "{}") || {};
  } catch (e) {
    return {};
  }
}
function dvAnsWrite(chId, obj) {
  try {
    window.localStorage.setItem("cl.dvAns." + chId, JSON.stringify(obj));
  } catch (e) {}
}
function dvFilled(q, v) {
  if (v === undefined || v === null || v === "") return 0;
  if (q.type === "table") return tableFilled(q, v);
  if (q.type === "grid") {
    var n = (q.rows || []).length || 1;
    var c = Array.isArray(v) ? v.filter(function (x) { return x !== null && x !== undefined && Number(x) >= 0; }).length : 0;
    return Math.min(1, c / n);
  }
  if (Array.isArray(v)) return v.length ? 1 : 0;
  if (typeof v === "string") return v.trim() ? 1 : 0;
  return 1;
}
var dvSaveTimer = {};
function dvSync(ch, ex, mine, all) {
  var qs = ex.questions || [];
  var f = 0;
  qs.forEach(function (q) { f += dvFilled(q, mine[q.id]); });
  var meta = dvMetaOf(ch.id) || { frac: {} };
  meta = { frac: Object.assign({}, meta.frac), pct: 0, cur: ex.id };
  meta.frac[ex.id] = qs.length ? Math.round((f / qs.length) * 100) / 100 : 0;
  var tot = Number(ch.exerciseCount) || 1;
  var sum = 0;
  Object.keys(meta.frac).forEach(function (k) { sum += meta.frac[k]; });
  meta.pct = Math.min(100, Math.round((sum / tot) * 100));
  S.dvMeta[ch.id] = meta;
  try { window.localStorage.setItem("cl.dvMeta." + ch.id, JSON.stringify(meta)); } catch (e) {}
  if (!ctx.sdk || !ctx.db || !ctx.uid) return;
  clearTimeout(dvSaveTimer[ch.id]);
  dvPending[ch.id] = true;
  dvSaveTimer[ch.id] = setTimeout(function () { dvFlush(ch.id); }, 700);
}
/* answers typed before the cloud save existed (or while offline): count them and push them once when the devoir opens */
function dvBackfill(ch, exs) {
  var all = dvAnsRead(ch.id);
  var meta = dvMetaOf(ch.id) || { frac: {} };
  var frac = Object.assign({}, meta.frac);
  var any = false;
  exs.forEach(function (ex) {
    var qs = ex.questions || [];
    if (!qs.length) return;
    var mine = all[ex.id] || {};
    var f = 0;
    qs.forEach(function (q) { f += dvFilled(q, mine[q.id]); });
    var v = Math.round((f / qs.length) * 100) / 100;
    if (v > 0) any = true;
    if (v !== frac[ex.id]) frac[ex.id] = v;
  });
  if (!any) return;
  var sum = 0;
  Object.keys(frac).forEach(function (k) { sum += frac[k]; });
  var pct = Math.min(100, Math.round((sum / (Number(ch.exerciseCount) || 1)) * 100));
  var same = JSON.stringify(frac) === JSON.stringify(meta.frac || {}) && meta.pct === pct;
  if (same && S.dvMeta[ch.id] && S.dvCloud && S.dvCloud[ch.id]) return;
  S.dvMeta[ch.id] = { frac: frac, pct: pct, cur: meta.cur || exs[0].id };
  try { window.localStorage.setItem("cl.dvMeta." + ch.id, JSON.stringify(S.dvMeta[ch.id])); } catch (e) {}
  dvPending[ch.id] = true;
  window.setTimeout(function () { dvFlush(ch.id); }, 300);
}
var dvPending = {};
var dvState = { s: "", why: "" };
function dvShowState() {
  document.querySelectorAll(".dv-saved").forEach(function (n) {
    n.className = "dv-saved" + (dvState.s ? " is-" + dvState.s : "");
    n.textContent = dvState.s ? t({ saving: "dvSaving", ok: "dvSaved", err: "dvSaveErr" }[dvState.s]) : "";
    n.title = dvState.why || "";
  });
}
function dvFlush(chId) {
  if (!dvPending[chId] || !ctx || !ctx.sdk || !ctx.db || !ctx.uid) return;
  dvPending[chId] = false;
  var json = "{}";
  try { json = JSON.stringify(dvAnsRead(chId)); } catch (e) {}
  dvState = { s: "saving", why: "" };
  dvShowState();
  ctx.sdk
    .setDoc(ctx.sdk.doc(ctx.db, "users", ctx.uid, "progress", chId), { dvAnsJson: json, dvMeta: S.dvMeta[chId], updatedAt: ctx.sdk.serverTimestamp() }, { merge: true })
    .then(function () {
      dvState = { s: "ok", why: "" };
      dvShowState();
    })
    .catch(function (e) {
      dvPending[chId] = true;
      dvState = { s: "err", why: String((e && (e.code || e.message)) || e) };
      dvShowState();
      console.warn("Couldn’t save the answers:", e);
    });
}
/* the work of a practical exam (the files of the editor and the database) follows the student from one device to another:
   one document users/{uid}/work/{chapterId} = { files, sql, ts }. The newest ts wins. The pictures, videos and sounds stay on the device. */
var WORK_MAX = 700000;
var workTimer = {};
var workPending = {};
function workLocal(id) {
  var o = { files: "", sql: "", ts: 0 };
  try {
    o.files = window.localStorage.getItem("cl.dvFiles." + id) || "";
    o.sql = window.localStorage.getItem("cl.db.dv:" + id) || "";
    o.ts = parseInt(window.localStorage.getItem("cl.work.ts." + id), 10) || 0;
  } catch (e) {}
  return o;
}
async function workPull(sdk) {
  if (!ctx || !ctx.db || !ctx.uid) return;
  var snap = await sdk.getDocs(sdk.collection(ctx.db, "users", ctx.uid, "work"));
  snap.docs.forEach(function (d) {
    var c = d.data();
    var loc = workLocal(d.id);
    if (typeof c.ts !== "number") return;
    if (c.ts > loc.ts) {
      try {
        window.localStorage.setItem("cl.dvFiles." + d.id, c.files || "");
        window.localStorage.setItem("cl.db.dv:" + d.id, c.sql || "");
        window.localStorage.setItem("cl.work.ts." + d.id, String(c.ts));
      } catch (e) {}
      if (dbHandles["dv:" + d.id]) delete dbHandles["dv:" + d.id]; // the next opening reads the new text
    } else if (loc.ts > c.ts) workTouch(d.id, loc.ts); // this device is newer (it worked offline): push it
  });
}
// something changed in the work: keep the time and send it a moment later
function workTouch(id, ts) {
  try {
    window.localStorage.setItem("cl.work.ts." + id, String(ts || Date.now()));
  } catch (e) {}
  if (!ctx || !ctx.sdk || !ctx.db || !ctx.uid) return;
  workPending[id] = true;
  clearTimeout(workTimer[id]);
  workTimer[id] = setTimeout(function () {
    workPush(id);
  }, 1500);
}
function workPush(id) {
  if (!workPending[id] || !ctx || !ctx.sdk || !ctx.db || !ctx.uid) return;
  var w = workLocal(id);
  if (w.files.length + w.sql.length > WORK_MAX) {
    dvState = { s: "err", why: "work too big" };
    dvShowState();
    return;
  }
  workPending[id] = false;
  ctx.sdk
    .setDoc(ctx.sdk.doc(ctx.db, "users", ctx.uid, "work", id), { files: w.files, sql: w.sql, ts: w.ts || Date.now(), updatedAt: ctx.sdk.serverTimestamp() })
    .catch(function (e) {
      workPending[id] = true;
      console.warn("Couldn’t save the work:", e);
    });
}
function dvFlushAll() {
  Object.keys(workPending).forEach(workPush);
  Object.keys(dvPending).forEach(dvFlush);
}
window.addEventListener("pagehide", dvFlushAll);
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") dvFlushAll(); });
function dvMetaOf(chId) {
  var m = S.dvMeta[chId];
  if (!m) {
    try { m = JSON.parse(window.localStorage.getItem("cl.dvMeta." + chId) || "null"); } catch (e) { m = null; }
  }
  return m;
}
function dvPct(ch) {
  var m = dvMetaOf(ch.id);
  if (m && typeof m.pct === "number") return m.pct;
  var tot = exTotal(ch);
  return tot ? Math.round((doneCount(ch) / tot) * 100) : 0;
}
function dvNorm(v) {
  return String(v == null ? "" : v).trim().toLowerCase().replace(/\s+/g, " ").replace(/,/g, ".");
}
// true / false, or null when the question is not auto-corrected
function dvRight(q, val, ans) {
  if (ans === undefined || ans === null) return null;
  if (q.type === "select" || q.type === "radio") return val === undefined || val === "" ? false : Number(val) === Number(ans);
  if (q.type === "multi") {
    var a = (Array.isArray(ans) ? ans : [ans]).map(Number).sort().join(",");
    var b = (Array.isArray(val) ? val : []).map(Number).sort().join(",");
    return a === b;
  }
  if (q.type === "tf") return val === ans;
  if (q.type === "text") {
    var list = Array.isArray(ans) ? ans : [ans];
    return list.some(function (x) {
      return dvNorm(x) === dvNorm(val) && dvNorm(val) !== "";
    });
  }
  return null;
}
function dvQuestions(ch, ex) {
  var qs = ex.questions;
  if (!Array.isArray(qs) || !qs.length) return null;
  // a "table" whose lines are read from the statement ("- (a) …"): the lines are taken from there
  qs = qs.map(function (q) {
    return q && q.type === "table" && !(q.rows || []).length && q.rowsFrom === "statement" ? Object.assign({}, q, { rows: extractRows(ex.statement) }) : q;
  });
  var ar = ctx.getLang() === "ar";
  var all = dvAnsRead(ch.id);
  var mine = all[ex.id] || {};
  var save = function () {
    all[ex.id] = mine;
    dvAnsWrite(ch.id, all);
    dvSync(ch, ex, mine, all);
  };
  var box = el("div", "dv-qs");
  var rows = {};
  var clearMarks = function () {
    Object.keys(rows).forEach(function (k) {
      rows[k].classList.remove("is-ok", "is-ko");
      rows[k].querySelectorAll(".dv-gr-row, .qt-row").forEach(function (g) {
        g.classList.remove("is-ok", "is-ko");
      });
    });
    score.textContent = "";
    good.hidden = true;
    goodOn = false;
    goods.forEach(function (g) {
      g.remove();
    });
    box.querySelectorAll(".dv-gr-good, .qt-good").forEach(function (g) {
      g.remove();
    });
    goods = [];
  };
  var changed = function () {
    save();
    clearMarks();
  };
  var TYPE_LABEL = { table: "dvTyTable", grid: "dvTyGrid", select: "dvTyChoice", multi: "dvTyMulti", radio: "dvTyRadio", tf: "dvTyTf", text: "dvTyText", code: "dvTyCode" };
  qs.forEach(function (q, i) {
    var row = el("div", "dv-q");
    rows[q.id] = row;
    var head = el("h4", "dv-q-h");
    head.append(el("span", "dv-q-n", "Q" + (i + 1)), el("span", "dv-q-l", (ar && q.label_ar ? q.label_ar : q.label) || ""));
    if (TYPE_LABEL[q.type]) head.append(el("span", "dv-q-type", t(TYPE_LABEL[q.type])));
    row.append(head);
    var opts = (ar && q.options_ar ? q.options_ar : q.options) || [];
    if (q.type === "select") {
      var sel = el("select", "dv-select");
      var o0 = el("option", "", t("dvPick"));
      o0.value = "";
      sel.append(o0);
      opts.forEach(function (o, k) {
        var op = el("option", "", o);
        op.value = String(k);
        sel.append(op);
      });
      if (mine[q.id] !== undefined && mine[q.id] !== "") sel.value = String(mine[q.id]);
      sel.addEventListener("change", function () {
        mine[q.id] = sel.value === "" ? "" : Number(sel.value);
        changed();
      });
      row.append(sel);
    } else if (q.type === "radio" || q.type === "multi") {
      var multi = q.type === "multi";
      var cur = multi ? (Array.isArray(mine[q.id]) ? mine[q.id].slice() : []) : mine[q.id];
      var list = el("div", "dv-opts");
      opts.forEach(function (o, k) {
        var b = el("button", "dv-opt");
        b.type = "button";
        b.append(el("span", multi ? "dv-cb" : "dv-rd"), el("span", "dv-opt-t", o));
        var paint = function () {
          var on = multi ? cur.indexOf(k) >= 0 : cur === k;
          b.classList.toggle("is-on", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        };
        paint();
        b.addEventListener("click", function () {
          if (multi) {
            var at = cur.indexOf(k);
            if (at >= 0) cur.splice(at, 1);
            else cur.push(k);
          } else cur = k;
          mine[q.id] = multi ? cur.slice() : cur;
          list.querySelectorAll(".dv-opt").forEach(function (x) {
            x._paint();
          });
          changed();
        });
        b._paint = paint;
        list.append(b);
      });
      row.append(list);
    } else if (q.type === "table") {
      // a table: the statement of each line, then one typed column per kind of answer
      var tv = Array.isArray(mine[q.id]) ? mine[q.id].slice() : [];
      row.append(
        tableNode(q, tv, function () {
          mine[q.id] = tv.slice();
          changed();
        }, { ar: ar }),
      );
    } else if (q.type === "grid") {
      // a table to tick: one choice per line (e.g. "Valide / Invalide")
      var cols = (ar && q.cols_ar ? q.cols_ar : q.cols) || [];
      var rl = (ar && q.rows_ar ? q.rows_ar : q.rows) || [];
      var cur2 = Array.isArray(mine[q.id]) ? mine[q.id].slice() : [];
      var grid = el("div", "dv-grid");
      rl.forEach(function (rt, ri) {
        var gr = el("div", "dv-gr-row");
        gr.append(el("span", "dv-gr-n", String(ri + 1)), el("span", "dv-gr-t", rt));
        var cells = el("div", "dv-gr-cells");
        cols.forEach(function (cn, ci) {
          var cb = el("button", "dv-gr-c" + (cur2[ri] === ci ? " is-on" : ""), cn);
          cb.type = "button";
          cb.setAttribute("aria-pressed", cur2[ri] === ci ? "true" : "false");
          cb.addEventListener("click", function () {
            cur2[ri] = ci;
            for (var z = 0; z < rl.length; z++) if (cur2[z] === undefined) cur2[z] = null;
            mine[q.id] = cur2.slice();
            cells.querySelectorAll(".dv-gr-c").forEach(function (x, xi) {
              x.classList.toggle("is-on", xi === ci);
              x.setAttribute("aria-pressed", xi === ci ? "true" : "false");
            });
            changed();
          });
          cells.append(cb);
        });
        gr.append(cells);
        grid.append(gr);
      });
      row.append(grid);
    } else if (q.type === "tf") {
      var tfBox = el("div", "dv-tf");
      [[true, "dvTrue"], [false, "dvFalse"]].forEach(function (c) {
        var b = el("button", "dv-tf-b" + (mine[q.id] === c[0] ? " is-on" : ""), t(c[1]));
        b.type = "button";
        b.addEventListener("click", function () {
          mine[q.id] = c[0];
          tfBox.querySelectorAll(".dv-tf-b").forEach(function (x) {
            x.classList.remove("is-on");
          });
          b.classList.add("is-on");
          changed();
        });
        tfBox.append(b);
      });
      row.append(tfBox);
    } else {
      var isCode = q.type === "code";
      if (isCode) {
        // the code type is the real editor window (same one as everywhere), its text kept with the other answers
        drafts[ch.id + "/" + ex.id + "#q-" + q.id] = mine[q.id] || drafts[ch.id + "/" + ex.id + "#q-" + q.id] || "";
        var cbx = answerBox(ch, ex, "q-" + q.id, t("dvTypeHere"), function () {}, undefined, true);
        cbx.ta.addEventListener("input", function () {
          mine[q.id] = cbx.ta.value;
          changed();
        });
        row.classList.add("is-editor");
        row.append(cbx.wrap);
        box.append(row);
        return;
      }
      var inp = el(isCode ? "textarea" : "input", isCode ? "dv-code" : "dv-input");
      if (!isCode) inp.type = "text";
      else inp.rows = 5;
      inp.placeholder = t("dvTypeHere");
      inp.spellcheck = false;
      inp.value = mine[q.id] || "";
      inp.addEventListener("input", function () {
        mine[q.id] = inp.value;
        changed();
      });
      row.append(inp);
    }
    box.append(row);
  });
  // check: marks right / wrong (the right answers come with the private solution, like the correction)
  var bar = el("div", "dv-qs-bar");
  var chk = el("button", "dv-btn is-ghost dv-check");
  chk.append(el("span", "dv-full", t("dvCheck")), el("span", "dv-short", t("dvCheckShort")));
  chk.type = "button";
  var score = el("span", "dv-score");
  var good = el("button", "dv-showgood", t("dvShowGood"));
  good.type = "button";
  good.hidden = true;
  var goodOn = false;
  var goods = [];
  var lastAns = null;
  chk.addEventListener("click", function () {
    chk.disabled = true;
    loadSolution(ch.id, ex.id).then(
      function () {
        chk.disabled = false;
        var ans = solAnswers[ch.id + "/" + ex.id];
        lastAns = ans;
        clearMarks();
        if (!ans) {
          score.textContent = t("dvNoAuto");
          return;
        }
        var n = 0;
        var m = 0;
        qs.forEach(function (q) {
          if (q.type === "table") {
            var sc = tableScore(q, mine[q.id], ans[q.id]);
            if (!sc.m) return;
            var trs = rows[q.id].querySelectorAll(".qt-row");
            sc.rows.forEach(function (ok, ri) {
              if (ok !== null && trs[ri]) trs[ri].classList.add(ok ? "is-ok" : "is-ko");
            });
            n += sc.n;
            m += sc.m;
            rows[q.id].classList.add(sc.n === sc.m ? "is-ok" : "is-ko");
            return;
          }
          if (q.type === "grid") {
            var want = Array.isArray(ans[q.id]) ? ans[q.id] : [];
            var have = Array.isArray(mine[q.id]) ? mine[q.id] : [];
            var els = rows[q.id].querySelectorAll(".dv-gr-row");
            var allOk = true;
            want.forEach(function (a, ri) {
              m++;
              var ok = have[ri] !== undefined && have[ri] !== null && Number(have[ri]) === Number(a);
              if (ok) n++;
              else allOk = false;
              if (els[ri]) els[ri].classList.add(ok ? "is-ok" : "is-ko");
            });
            rows[q.id].classList.add(allOk ? "is-ok" : "is-ko");
            return;
          }
          var r = dvRight(q, mine[q.id], ans[q.id]);
          if (r === null) return;
          m++;
          if (r) n++;
          rows[q.id].classList.add(r ? "is-ok" : "is-ko");
        });
        score.textContent = tf2(n, m);
        good.hidden = n === m;
      },
      function () {
        chk.disabled = false;
        score.textContent = t("loadFail");
      }
    );
  });
  var tf2 = function (n, m) {
    return tf("dvScore", { n: n, m: m });
  };
  good.addEventListener("click", function () {
    if (!lastAns || goodOn) return;
    goodOn = true;
    good.hidden = true;
    qs.forEach(function (q) {
      var a = lastAns[q.id];
      if (a === undefined || a === null || !rows[q.id].classList.contains("is-ko")) return;
      if (q.type === "table") {
        rows[q.id].querySelectorAll(".qt-row.is-ko").forEach(function (g) {
          var ri = Array.prototype.indexOf.call(rows[q.id].querySelectorAll(".qt-row"), g);
          var gr = el("tr", "qt-good");
          var gtd = el("td", "", "✓ " + (tableGood(q, a, ri, ar) || "—"));
          gtd.colSpan = 99;
          gr.append(gtd);
          g.after(gr);
        });
        return;
      }
      if (q.type === "grid") {
        var gcols = (ar && q.cols_ar ? q.cols_ar : q.cols) || [];
        rows[q.id].querySelectorAll(".dv-gr-row.is-ko").forEach(function (g) {
          var ri = Array.prototype.indexOf.call(rows[q.id].querySelectorAll(".dv-gr-row"), g);
          g.append(el("span", "dv-gr-good", "✓ " + (gcols[a[ri]] || "")));
        });
        return;
      }
      var txt;
      if (q.type === "tf") txt = a ? t("dvTrue") : t("dvFalse");
      else if (q.type === "multi") txt = (Array.isArray(a) ? a : [a]).map(function (k) { return (q.options || [])[k]; }).join(" · ");
      else if (q.type === "select" || q.type === "radio") txt = (q.options || [])[a];
      else txt = Array.isArray(a) ? a[0] : a;
      var g = el("p", "dv-good", "✓ " + txt);
      goods.push(g);
      rows[q.id].append(g);
    });
  });
  bar.append(score, good);
  box.append(bar);
  box.chk = chk; // the button lives in the footer row, next to "next step"
  return box;
}

var runHost = null; // the right column of a practical devoir (wide screens), where its alerts go
function exercisesPart(ch) {
  var box = el("div", "ch-ex");
  var cur = S.cur;
  if (!cur || cur.loading) {
    box.append(skeleton("rows"));
  } else if (cur.failed) {
    var fail = el("div", "student-empty");
    fail.append(el("b", "", t("loadFail")));
    var retry = el("button", "pc-btn", t("retry"));
    retry.type = "button";
    retry.addEventListener("click", function () {
      loadExercises(ch.id).then(null, function () {});
      render();
    });
    fail.append(retry);
    box.append(fail);
  } else {
    var exs = cur.exercises;
    var st0 = statusOf(ch.id);
    var curId = currentExerciseId(ch);
    var want = openEx[ch.id];
    var selIdx = -1;
    if (topAlert && ch.kind === "serie") hideTopAlert(); // a new page of the exercises: the old reminder is stale
    exs.forEach(function (e, i) {
      var lockedE = !st0[e.id] && !!curId && curId !== e.id && ch.kind !== "devoir" && ch.kind !== "serie";
      if (e.id === want && !lockedE) selIdx = i;
    });
    if (selIdx < 0) {
      selIdx = exs.findIndex(function (e) {
        return e.id === curId;
      });
      if (selIdx < 0) selIdx = exs.length - 1; // everything is done: show the last one
    }
    var isDv = ch.kind === "devoir";
    var paper = null;
    if (isDv) {
      paper = paperPart(ch, exs);
      if (ch.session !== "pratique") {
        // theory devoir: the sheet on the left and the answers on the right (one at a time on narrow screens)
      } else box.append(paper);
      if (ch.session === "pratique") {
        // wide screens: the chrono alert and the editor note sit in the right column, which replaces the notes
        if (runHost) {
          var corrOut = el("div", "pp-run-corr");
          runHost.append(practiceRun(ch, exs, corrOut));
          box.append(corrOut);
        } else box.append(practiceRun(ch, exs));
      }
    } else box.append(exParcours(ch, exs, selIdx, curId));
    var det = el("div", "ex-detail" + (isDv ? " is-paper" : ""));
    if (isDv && ch.session === "pratique") {
      // a practical exam is done in the editor (and corrected by the timer): no answers section
      return box;
    }
    if (isDv) {
      dvBackfill(ch, exs);
      var dhead = el("div", "dv-ans-head");
      var goTo = function (k) {
        openEx[ch.id] = exs[k].id;
        render();
        window.requestAnimationFrame(function () {
          var rp = document.querySelector(".dv-split-r");
          if (rp) rp.scrollTop = 0;
        });
      };
      var navBox = function () {
        var nv = el("div", "dv-nav");
        var pv = el("button", "dv-nav-b", "‹");
        pv.type = "button";
        pv.title = t("dvPrev");
        pv.setAttribute("aria-label", t("dvPrev"));
        pv.disabled = selIdx <= 0;
        pv.addEventListener("click", function () {
          goTo(selIdx - 1);
        });
        var nx = el("button", "dv-nav-b", "›");
        nx.type = "button";
        nx.title = t("dvNext");
        nx.setAttribute("aria-label", t("dvNext"));
        nx.disabled = selIdx >= exs.length - 1;
        nx.addEventListener("click", function () {
          goTo(selIdx + 1);
        });
        nv.append(pv, el("span", "dv-nav-n", tf("dvExOf", { i: selIdx + 1, n: exs.length })), nx);
        return nv;
      };
      var svd = el("span", "dv-saved");
      dhead.append(el("h3", "pp-corr", t("dvAnswers")), svd, navBox());
      window.requestAnimationFrame(dvShowState);
      det.append(dhead);
      var tabs = el("div", "pp-exs");
      exs.forEach(function (e, i) {
        var st1 = st0[e.id];
        var lk = !st1 && !!curId && curId !== e.id && ch.kind !== "devoir";
        var short = (i < 9 ? "0" : "") + (i + 1);
        var b = el("button", "pp-ex-tab" + (i === selIdx ? " is-on" : "") + (st1 ? " is-" + st1 : ""), short);
        if (e.label) b.title = e.label;
        b.type = "button";
        b.disabled = lk;
        b.addEventListener("click", function () {
          openEx[ch.id] = e.id;
          render();
        });
        tabs.append(b);
      });
      // the arrows and "Exercice i / n" are enough: no row of numbers
      if (exs[selIdx] && exs[selIdx].label) det.append(el("h4", "pp-part", exs[selIdx].label));
    }
    var foot = null;
    var qf = isDv ? dvQuestions(ch, exs[selIdx]) : null;
    if (qf) det.append(qf);
    det.append(exerciseCard(ch, exs[selIdx], selIdx));
    if (qf && qf.chk) {
      foot = el("div", "dv-foot");
      foot.append(qf.chk);
      det.append(foot);
    }
    if (isDv && selIdx < exs.length - 1) {
      var nextBtn = el("button", "dv-btn dv-next");
      nextBtn.append(el("span", "dv-full", t("dvNext") + " →"), el("span", "dv-short", t("dvNextShort") + " →"));
      nextBtn.type = "button";
      nextBtn.addEventListener("click", function () {
        openEx[ch.id] = exs[selIdx + 1].id;
        render();
        window.requestAnimationFrame(function () {
          var rp = document.querySelector(".dv-split-r");
          if (rp) rp.scrollTop = 0;
        });
      });
      if (foot) foot.append(nextBtn);
      else det.append(nextBtn);
    }
    if (isDv) {
      var pane = dvPane[ch.id] === "mine" ? "mine" : "task";
      var split = el("div", "dv-split");
      split.setAttribute("data-pane", pane);
      var sw = el("div", "dv-sw");
      var swb = [];
      [["task", t("ppSheet")], ["editor", t("dvAnswers")]].forEach(function (v) {
        var b = tabButton(v[0], v[1]);
        var key = v[0] === "task" ? "task" : "mine";
        b.setAttribute("aria-pressed", key === pane ? "true" : "false");
        b.addEventListener("click", function () {
          dvPane[ch.id] = key;
          split.setAttribute("data-pane", key);
          swb.forEach(function (x) {
            x.b.setAttribute("aria-pressed", x.k === key ? "true" : "false");
          });
        });
        swb.push({ b: b, k: key });
        sw.append(b);
      });
      var dl = el("div", "dv-split-l");
      dl.append(paper);
      var dr = el("div", "dv-split-r");
      dr.append(det);
      split.append(dl, dr);
      box.append(sw, split);
    } else if (ch.kind === "serie") box.append(serieViewer(ch, exs, selIdx, curId, det));
    else box.append(det);
  }
  return box;
}

/* ---------------- post-its of the résumé: notes that have a place on the page ---------------- */
var PIN_KEY = "cl.pins";
function localPins() {
  try {
    return JSON.parse(localStorage.getItem(PIN_KEY) || "{}") || {};
  } catch (e) {
    return {};
  }
}
function rememberPin(id, pin) {
  try {
    var m = localPins();
    m[id] = pin;
    localStorage.setItem(PIN_KEY, JSON.stringify(m));
  } catch (e) {}
}
function pinOf(n) {
  var p = n.pin || localPins()[n.id]; // the database first (same place on every device); the copy on this device when the rules refused the field
  return p && typeof p === "object" && isFinite(p.b) && isFinite(p.x) && isFinite(p.y) ? { b: Number(p.b), x: Number(p.x), y: Number(p.y) } : null;
}
function pinnedNotes(chId) {
  return notesOf(chId)
    .filter(function (n) {
      return pinOf(n);
    })
    .reverse();
}
var pinMount = null; // the post-its currently on screen
/* write a post-it as a normal note (same collection), with its place; old Firestore rules may not know "pin": then the place stays on this device */
async function pinWrite(chId, id, d) {
  var sdk = ctx.sdk;
  var color = NOTE_COLORS[d.color] ? d.color : NOTE_ORDER[0];
  if (id) rememberPin(id, d.pin);
  var data = { chapterId: chId, title: String(d.title || "").slice(0, NOTE_TITLE_MAX), body: String(d.body || "").slice(0, NOTE_BODY_MAX), color: color, pin: d.pin, updatedAt: Date.now() };
  var ref = id ? sdk.doc(ctx.db, "users", ctx.uid, "notes", id) : sdk.doc(sdk.collection(ctx.db, "users", ctx.uid, "notes"));
  try {
    await sdk.setDoc(ref, data);
  } catch (e1) {
    var plain = Object.assign({}, data);
    delete plain.pin;
    try {
      await sdk.setDoc(ref, plain);
    } catch (e2) {
      delete plain.color;
      await sdk.setDoc(ref, plain);
      rememberNoteColor(ref.id, color);
    }
    rememberPin(ref.id, d.pin);
    rememberNoteColor(ref.id, color);
  }
  rememberPin(ref.id, d.pin);
  var saved = Object.assign({ id: ref.id }, data);
  S.notes = [saved].concat(
    S.notes.filter(function (n) {
      return n.id !== ref.id;
    })
  );
  return saved;
}
function mountPins(rootEl, ch, nbBtn, addBtn) {
  if (!ctx.uid || !ctx.db) return;
  var shown = true;
  var pm = mountPostits(rootEl, {
    lang: ctx.getLang(),
    notes: pinnedNotes(ch.id).map(function (n) {
      return { id: n.id, title: n.title, body: n.body, color: noteColorOf(n, 0), pin: pinOf(n), updatedAt: n.updatedAt };
    }),
    create: function (pin, color, body, title) {
      return pinWrite(ch.id, "", { pin: pin, color: color, body: body, title: title });
    },
    update: function (id, patch) {
      var cur = S.notes.filter(function (n) {
        return n.id === id;
      })[0];
      if (!cur) return Promise.resolve();
      return pinWrite(ch.id, id, {
        title: patch.title !== undefined ? patch.title : cur.title,
        body: patch.body !== undefined ? patch.body : cur.body,
        color: patch.color || noteColorOf(cur, 0),
        pin: patch.pin || pinOf(cur),
      });
    },
    remove: function (id) {
      return removeNote(id);
    },
    onCount: function (n) {
      if (nbBtn) nbBtn.textContent = t("tabNotes") + " · " + n;
    },
    onError: function (msg) {
      noteError = msg;
    },
  });
  pm.setVisible(shown);
  if (addBtn)
    addBtn.addEventListener("click", function () {
      pm.add();
    });
  pinMount = pm;
}

function renderView(view, ch) {
  if (pinMount) {
    pinMount.destroy();
    pinMount = null;
  }
  view.textContent = "";
  var wide = notesWide.matches;
  var listKind = ch.kind === "serie" || ch.kind === "devoir"; // series and devoirs have no notes column
  var prat = ch.kind === "devoir" && ch.session === "pratique";
  var tab = curTab(ch);
  // the Course tab: the notes column is optional (a button opens and closes it); elsewhere it stays as before
  var onResume = tab === "course" && !!parseResume(ch.resume) && (courseMode[ch.id] || "resume") === "resume";
  // no notes column any more: the notes are a page of their own (button in the bar at the bottom); only the practical devoir keeps its side panel
  var side = wide && prat;
  view.className = "ch-grid" + (side ? " has-side" : "");
  syncRail(ch, "chapter");

  var main = el("div", "ch-main");
  // top of the chapter: breadcrumb "Matières › Programmation › Chapitre", then the big title and the progress line (same look as a subject)
  var goSub = function () {
    openSubject(ch.subject, viewOf(ch));
  };
  var crumb = el("nav", "sv-crumb");
  crumb.setAttribute("aria-label", t("allSubjects"));
  var home = el("button", "sv-crumb-link", t("subjects"));
  home.type = "button";
  home.addEventListener("click", closeToHome);
  var subLink = el("button", "sv-crumb-link", t("s_" + ch.subject));
  subLink.type = "button";
  subLink.setAttribute("aria-label", tf("back", { name: t("s_" + ch.subject) }));
  subLink.addEventListener("click", goSub);
  var sep = ctx.getLang() === "ar" ? "‹" : "›";
  var title = ctx.getLang() === "ar" && ch.title_ar ? ch.title_ar : ch.title;
  crumb.append(home, el("span", "sv-crumb-sep", sep), subLink, el("span", "sv-crumb-sep", sep), clipText("b", "", title || ""));

  var hero;
  if (ch.kind === "serie") hero = serieHero(ch, title);
  else {
    hero = el("header", "sv-head ch-head");
    var htext = el("div", "sv-head-text");
    var total = Number(ch.exerciseCount) || 0;
    htext.append(ch.kind === "devoir" ? clipText("h1", "sv-head-title", title || "") : el("h1", "sv-head-title", title || ""));
    if (total && ch.kind === "devoir" && ch.session !== "pratique") htext.append(el("p", "sv-head-intro", tf("dvPctDone", { p: dvPct(ch) }) + " · " + tf("dvStCount", { n: total })));
    else if (total && ch.session !== "pratique") htext.append(el("p", "sv-head-intro", tf("progress", { done: doneCount(ch), total: total })));
    hero.append(htext);
  }

  backTargets.view = {
    label: tf("back", { name: t("s_" + ch.subject) }),
    fn: goSub,
  };
  var slot = el("div", "ch-back-slot");
  slot.append(crumb);
  if (ch.subject === "prog") slot.append(algoButton());
  main.append(slot, hero);

  if (tab === "course") {
    var rsData = parseResume(ch.resume);
    var mode = rsData ? courseMode[ch.id] || "resume" : "full";
    var bar = el("div", "rs-tools");
    // the Résumé / Cours complet / Exercices switch is the bar at the bottom of the page; the notes button is only for the full lesson
    var nb = null;
    var addBtn = null;
    if (bar.childNodes.length) main.append(bar);
    if (mode === "resume") {
      var rvEl = (
        renderResume(ch, rsData, {
          lang: ctx.getLang(),
          onFull: function (title) {
            // jump to the matching section of the full lesson, open
            var secs = lessonSections(ch.rappel);
            var want = String(title).trim().toLowerCase();
            for (var i = 0; i < secs.length; i++) {
              if (lessonKind(secs[i].title, secs[i].body).title.trim().toLowerCase() === want) {
                sectionOpen[ch.id + "#" + i] = true;
                break;
              }
            }
            courseMode[ch.id] = "full";
            render();
            window.requestAnimationFrame(function () {
              var o = document.querySelector("details.lesson-card[open]");
              if (o) o.scrollIntoView({ behavior: "smooth", block: "start" });
            });
          },
        })
      );
      main.append(rvEl);
      if (!listKind) mountPins(rvEl, ch, nb, addBtn);
    } else main.append(lessonBlock(ch, true));
  }
  else if (tab === "notes") main.append(notesSection(ch, false));
  else {
    runHost = side && prat ? el("div", "ch-side-run") : null;
    main.append(exercisesPart(ch));
  }
  view.append(main);

  if (side) {
    var aside = el("aside", "ch-side");
    if (prat) {
      if (runHost) aside.append(runHost);
    } else aside.append(notesSection(ch, true));
    view.append(aside);
    if (true) {
      // same top line as the first box of the page (sheet box, "Ton parcours", the lesson)
      var alignSide = function () {
        if (!aside.isConnected) {
          window.removeEventListener("resize", alignSide);
          return;
        }
        var target = main.querySelector(prat ? ".pp-box" : ".ex-parcours, .rs-root > :first-child, .ch-block, .ch-lesson, .ch-content");
        if (!target) return;
        aside.style.marginTop = "0px";
        var d = target.getBoundingClientRect().top - aside.getBoundingClientRect().top;
        aside.style.marginTop = Math.max(0, Math.round(d)) + "px";
        // same height as the sheet box
        if (runHost0) runHost0.style.height = Math.round(target.getBoundingClientRect().height) + "px";
      };
      var runHost0 = runHost;
      window.requestAnimationFrame(alignSide);
      window.setTimeout(alignSide, 400);
      // the sheet box arrives after the exercises are loaded and changes size with the window: follow the whole main column
      if (window.ResizeObserver) new ResizeObserver(alignSide).observe(main);
      window.addEventListener("resize", alignSide);
    }
  }
  runHost = null;
  syncBackButton();
}

/* Opening the exercises lands on the exercise the student has reached (not on the first one, already finished).
   Runs once per visit: it waits for the exercises to be loaded, and does nothing if the first exercise is the current one. */
function scrollToCurrentExercise(ch) {
  if (autoScrolled[ch.id]) return;
  if (!S.cur || S.cur.id !== ch.id || S.cur.loading || S.cur.failed || !S.cur.exercises) return;
  var id = currentExerciseId(ch);
  autoScrolled[ch.id] = true;
  if (!id || S.cur.exercises[0].id === id) return;
  // two frames: the cards are in the page and the layout has settled (opening animations included)
  window.requestAnimationFrame(function () {
    window.requestAnimationFrame(function () {
      var card = document.getElementById("ex-" + id);
      if (!card) return;
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  });
}

/* ---------------- entry points ---------------- */
/* ---------------- home boxes: progress (left) and "pick up where you stopped" (blue) ---------------- */
function summary() {
  var total = 0;
  var done = 0;
  var review = 0;
  var resume = null;
  var started = null;
  var firstOpen = null;
  S.chapters.forEach(function (c) {
    var n = Number(c.exerciseCount) || 0;
    if (!n) return;
    var st = statusOf(c.id);
    var keys = Object.keys(st);
    var d = keys.filter(function (k) {
      return st[k] === "done" || st[k] === "mid" || st[k] === "review"; // finished = any of the three evaluations
    }).length;
    var r = keys.filter(function (k) {
      return st[k] === "review" || st[k] === "mid"; // to revisit: a part of the finished ones
    }).length;
    total += n;
    done += d;
    review += r;
    if (d < n) {
      if (!firstOpen) firstOpen = c;
      if (!started && d > 0) started = c;
    }
  });
  resume = started || firstOpen;
  return {
    total: total,
    done: done,
    review: review,
    left: Math.max(0, total - done),
    chapter: resume,
    started: !!started,
  };
}

function chapterTitle(ch) {
  return ctx.getLang() === "ar" && ch.title_ar ? ch.title_ar : ch.title;
}

function paintMe() {
  var box = $("sMe");
  if (!box || !ctx || !ctx.me) return;
  var m = ctx.me();
  var sum = summary();
  var pct = sum.total ? Math.round((sum.done / sum.total) * 100) : 0;
  box.textContent = "";

  var ring = el("div", "me-ring");
  var R = 60;
  var C = 2 * Math.PI * R;
  var svgNS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 132 132");
  svg.setAttribute("aria-hidden", "true");
  function circle(cls) {
    var c = document.createElementNS(svgNS, "circle");
    c.setAttribute("cx", "66");
    c.setAttribute("cy", "66");
    c.setAttribute("r", String(R));
    c.setAttribute("class", cls);
    return c;
  }
  // the ring as before (the done part, one empty track with round ends and a small gap), but the done part is
  // coloured by subject: Programmation blue, STI green, side by side in proportion to what was done in each
  var subDone = { prog: 0, sti: 0 };
  S.chapters.forEach(function (c) {
    if (subDone[c.subject] === undefined) return;
    subDone[c.subject] += doneCount(c);
  });
  var parts = ["prog", "sti"].filter(function (k) {
    return subDone[k] > 0;
  });
  var doneSum = parts.reduce(function (n, k) {
    return n + subDone[k];
  }, 0);
  if (pct <= 0) {
    svg.append(circle("me-ring-bg")); // nothing done yet: the whole track
  } else {
    var full = pct >= 100;
    var GAP = 13;
    var L1 = (C * Math.min(pct, 100)) / 100;
    var SEG = 12; // gap between the blue and the green part (round caps eat 8 of it)
    var avail = L1 - (parts.length - 1) * SEG;
    var pos = 0;
    parts.forEach(function (k) {
      var len = Math.max(0.1, (avail * subDone[k]) / doneSum);
      var arc = circle("me-ring-fg" + (k === "sti" ? " is-sti" : ""));
      arc.setAttribute("stroke-linecap", "round");
      arc.setAttribute("stroke-dasharray", len + " " + C);
      arc.setAttribute("stroke-dashoffset", String(-pos));
      var tt = document.createElementNS(svgNS, "title");
      tt.textContent = t("s_" + k) + " · " + subDone[k];
      arc.append(tt);
      svg.append(arc);
      pos += len + SEG;
    });
    var rest = C - L1 - 2 * GAP;
    if (!full && rest > 1) {
      var tr = circle("me-ring-bg is-cap");
      tr.setAttribute("stroke-linecap", "round");
      tr.setAttribute("stroke-dasharray", rest + " " + C);
      tr.setAttribute("stroke-dashoffset", String(-(L1 + GAP)));
      svg.append(tr);
    }
  }
  var face = el("div", "me-avatar");
  face.append(m.avatar);
  ring.append(svg, face);
  if (m.level) ring.append(el("span", "me-lvl", m.level));
  var pctBadge = el("span", "me-pct-badge", pct + "%"); // the total, on the ring (the arcs keep showing STI and Programmation apart)
  pctBadge.title = t("mePct");
  ring.append(pctBadge);

  var hello = t("hello") + (m.first ? (ctx.getLang() === "ar" ? " " : ", ") + m.first : "");
  var sub = el("p", "me-sub", t("meSub"));
  var note = el("p", "me-note", t("meNote"));
  note.hidden = true;
  var why = el("button", "me-info", "i");
  why.type = "button";
  why.title = t("meNote");
  why.setAttribute("aria-label", t("meNote"));
  why.setAttribute("aria-expanded", "false");
  why.addEventListener("click", function () {
    note.hidden = !note.hidden;
    why.setAttribute("aria-expanded", String(!note.hidden));
  });
  sub.append(why);
  var stats = el("div", "me-stats");
  [
    [sum.done, "stDone"],
    [sum.review, "stReview"],
    [sum.left, "stLeft"],
  ].forEach(function (x) {
    var cell = el("div", "me-st");
    cell.append(el("b", "", String(x[0])), el("span", "", t(x[1])));
    stats.append(cell);
  });
  box.append(ring, el("h2", "me-hello", hello), sub, stats, note);
}

function paintResume() {
  var box = $("sResume");
  if (!box) return;
  box.textContent = "";
  box.className = "s-resume";
  var mark = el("img", "rs-mark");
  mark.src = "Images/logo-icon.svg";
  mark.alt = "";
  box.append(mark);
  if (S.loading || !ctx || !ctx.ready()) {
    box.append(skeleton("line"));
    return;
  }
  var sum = summary();
  var ch = sum.chapter;
  if (!ch) {
    box.classList.add("is-quiet");
    box.append(
      el("span", "rs-cap", t(sum.total ? "resumeAllDone" : "resumeNone")),
      el("p", "rs-sub", sum.total ? t("resumeAllDoneSub") : ""),
    );
    return;
  }
  var n = Number(ch.exerciseCount) || 0;
  var d = doneCount(ch);
  box.classList.add("is-" + ch.subject); // the progress line takes the colour of the subject
  box.append(el("span", "rs-cap", t(sum.started ? "resumeCap" : "resumeStartCap")));
  var h = el("h2", "rs-title", chapterTitle(ch) || "");
  h.setAttribute("dir", "auto");
  box.append(h);
  var chips = el("div", "rs-chips");
  chips.append(el("span", "rs-chip", t("s_" + ch.subject)));
  if (ch.part) chips.append(el("span", "rs-chip is-lime", tf("partN", { n: ch.part })));
  box.append(chips);
  var bottom = el("div", "rs-bottom");
  var meter = el("div", "rs-meter");
  meter.append(el("span", "rs-meta", tf("progress", { done: d, total: n })));
  var bar = el("span", "rs-bar");
  segBar(bar, (d / n) * 100);
  meter.append(bar);
  var btn = el("button", "rs-btn", t(sum.started ? "resumeBtn" : "resumeStartBtn") + " →");
  btn.type = "button";
  btn.addEventListener("click", function () {
    openChapter(ch.id);
  });
  bottom.append(meter, btn);
  box.append(bottom);
}

function goSubjects() {
  var r = readRoute();
  if (r.c || r.s) closeToHome();
  var sec = $("sChaptersSection");
  if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior: "smooth", block: "start" });
}

var FAB_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="8" height="11" rx="2"/><rect x="13" y="9" width="8" height="11" rx="2"/><path d="M7 19h3"/></svg>';
// the algorithms button: lives in the back row of every Programmation page (and as a round button once the page scrolls)
var algoShow = false;
var floatAlgo = null;
function algoButton(float) {
  var label = libraryLabel(ctx.getLang());
  var b = el("button", "ch-back ch-algo" + (float ? " ch-back-float ch-algo-float" : ""));
  b.type = "button";
  b.append(icon(FAB_ICON, "ch-back-ico"), el("span", "", label));
  var hint = ctx.getLang() === "ar" ? "عرض خوارزمية بالرسم المتحرك" : "Visualiser un algorithme pas à pas";
  b.setAttribute("aria-label", hint);
  b.title = hint;
  b.addEventListener("click", function () {
    openAlgoLibrary(vizOpts());
  });
  return b;
}
function getFloatAlgo() {
  if (floatAlgo) return floatAlgo;
  floatAlgo = algoButton(true);
  floatAlgo.querySelector("span:not(.ch-back-ico)").remove();
  floatAlgo.tabIndex = -1;
  document.body.append(floatAlgo);
  return floatAlgo;
}
function syncFab(show) {
  algoShow = !!show;
  var old = document.getElementById("avFab");
  if (old) old.remove(); // the old round button in the corner no longer exists
  var fa = getFloatAlgo();
  var hint = ctx.getLang() === "ar" ? "عرض خوارزمية بالرسم المتحرك" : "Visualiser un algorithme pas à pas";
  fa.setAttribute("aria-label", hint);
  fa.title = hint;
  syncBackButton();
}

function render() {
  if (!ctx) return;
  if (ctx.ready() && S.loadedKey !== ctx.getLevel() && !S.loading) {
    load();
    return;
  }
  var homeGrid = $("sHomeGrid");
  var meBox = $("sMe");
  var resumeBox = $("sResume");
  var placement = $("sPlacement");
  var section = $("sChaptersSection");
  var view = $("sChapterView");
  var list = $("sChapters");
  if (!list || !view) return;

  var route = readRoute();
  var id = route.c;
  var ch = id ? findChapter(id) : null;
  var opening = !!id && (ch || S.loading || !ctx.ready());

  // greeting, calendar and level card belong to the home page only (not inside a subject, not inside a chapter)
  var subs = subjectList();
  var inSubject = !opening && subs.length > 1 && subs.indexOf(route.s) >= 0;
  var onHome = !opening && !inSubject;
  // the tab title says where the student is (several tabs open on Classek stay tellable apart)
  try {
    var pageT = ch ? chapterTitle(ch) : inSubject ? t("s_" + route.s) : "";
    document.title = pageT ? pageT + " · Classek" : "Classek";
  } catch (e) {}
  var week = $("sWeek");
  if (homeGrid) {
    homeGrid.hidden = !!opening;
    homeGrid.classList.toggle("is-solo", !onHome);
  }
  var sideBox = $("sHomeSide");
  if (sideBox) sideBox.hidden = !onHome;
  if (meBox) meBox.hidden = !onHome;
  if (resumeBox) resumeBox.hidden = !onHome;
  if (onHome) {
    paintMe();
    paintResume();
  }
  if (placement) placement.hidden = !onHome;
  if (week) week.hidden = !onHome;
  if (section) section.hidden = !!opening;
  view.hidden = !opening;
  syncRail(opening && ch ? ch : null, inSubject ? "subject" : "home");
  syncNoteModal(opening && ch ? ch : null);
  syncFab((inSubject && route.s === "prog") || (opening && !!ch && ch.subject === "prog"));

  if (!opening) {
    if (id) {
      closeToHome(); // unknown chapter id in the address
      return;
    }
    S.cur = null;
    autoScrolled = {};
    renderList(list, route);
    return;
  }
  if (!ch) {
    view.textContent = "";
    view.append(skeleton("rows"));
    return;
  }
  if (!S.cur || S.cur.id !== id) {
    loadExercises(id);
    window.scrollTo(0, 0);
  }
  renderView(view, ch);
}

export var Chapters = {
  /* the real answer editor (code window, symbols, "Ouvrir l'éditeur"), for the admin preview: nothing is saved */
  previewEditor: function (lang, subject, placeholder) {
    if (!ctx) ctx = { getLang: function () { return "fr"; }, getLevel: function () { return 1; }, ready: function () { return false; }, topicOf: function () { return ""; }, subjectIcon: function () { return ""; } };
    var bx = answerBox({ id: "__preview", subject: subject || "prog" }, { id: "p" + Math.random().toString(36).slice(2, 6), lang: lang || "algo" }, "q", placeholder || t("dvTypeHere"), function () {}, undefined, true);
    return bx.wrap;
  },
  skeleton: skeleton, // grey bars with a light shine: what is shown while something loads (kind: cards | grid | rows | line)
  /* what the weekly bilan needs: chapters (with their quiz banks) and the exercise statuses */
  snapshot: function () {
    return { chapters: S.chapters, status: S.status, loading: S.loading, failed: S.failed };
  },
  /* wait for the chapters to be loaded (loads them if nobody did yet) */
  ensure: async function () {
    for (var i = 0; i < 100 && S.loading; i++) await new Promise(function (r) { setTimeout(r, 100); });
    if (!S.chapters.length && !S.loading && ctx && ctx.ready()) await load();
    return S.chapters;
  },
  /* c: { sdk, db, uid, getLang(), getLevel(), ready(), topicOf(key), subjectIcon(subject) } */
  init: function (c) {
    ctx = c;
    loadThink();
    startThinkTicker();
    /* a reload (or a quick return) keeps the student where he was: same page, same tab, same place on the page.
       Only after a long absence does the site start again on the subjects page. */
    resumePlace();
    window.addEventListener("hashchange", function () {
      placeHoldY = null;
      placeSave(true);
      render();
    });
    window.addEventListener("scroll", placeSaveSoon, { passive: true });
    window.addEventListener("pagehide", function () {
      placeSave();
    });
    document.addEventListener("visibilitychange", function () {
      placeSave();
    });
    setInterval(function () {
      if (!document.hidden) placeSave();
    }, 20000);
    window.addEventListener("scroll", syncBackButton, { passive: true });
    RAIL_BTNS.forEach(function (b) {
      var btn = $(b[0]);
      if (btn) {
        btn.addEventListener("click", function () {
          pickTab(b[1]);
        });
      }
    });
    SV_BTNS.forEach(function (b) {
      var btn = $(b[0]);
      if (btn)
        btn.addEventListener("click", function () {
          var cc = currentChapter();
          var sub = cc ? cc.subject : readRoute().s;
          if (sub) openSubject(sub, b[1]);
        });
    });
    var rh = $("rHome");
    if (rh) rh.addEventListener("click", closeToHome);
    var rs = $("rSubjects");
    if (rs) rs.addEventListener("click", goSubjects);
    var onResize = function () {
      if (readRoute().c) render(); // the notes move between their column and the tab bar when the width crosses the breakpoint
    };
    if (notesWide.addEventListener) notesWide.addEventListener("change", onResize);
    else if (notesWide.addListener) notesWide.addListener(onResize);
  },
  home: closeToHome,
  render: render,
};
