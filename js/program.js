// ============================================================================
//  LE PROGRAMME — le fichier à modifier si tu veux changer la base de l'appli.
//
//  Le plus simple reste de passer par l'écran « Réglages » de l'appli.
//  Attention : dès que tu modifies le programme dans les Réglages, c'est ta
//  version du téléphone qui compte. « Remettre le programme d'origine » (dans
//  les Réglages) recharge ce fichier.
//
//  ex(identifiant, nom, muscles principaux, muscles secondaires, séries,
//     répétitions min, répétitions max, repos en secondes, dossier de photos,
//     consigne, { options })
//
//  L'identifiant relie l'exercice à son historique : ne le change jamais.
//  Options : start (charge de départ en kg), hint (indication de charge),
//            unit ('reps', 's' pour secondes, 'tours'), body (poids du corps),
//            side (par bras / par jambe), v (variantes proposées).
// ============================================================================

// Repos des exercices socle : le programme d'origine n'en donne pas.
const REPOS_SOCLE = 60;

function ex(id, name, primary, secondary, sets, min, max, rest, photo, cue, o = {}) {
  return {
    id, name, primary, secondary, sets, min, max, rest, photo, cue,
    start: o.start ?? null, hint: o.hint || '', unit: o.unit || 'reps',
    body: !!o.body, side: o.side || '', socle: !!o.socle, variants: o.v || [],
  };
}
const socle = (id, name, p, s, sets, reps, photo, cue, o = {}) =>
  ex(id, name, p, s, sets, reps, reps, o.rest || REPOS_SOCLE, photo, cue, { ...o, socle: true });

// Variante : [identifiant, nom, dossier de photos, muscles principaux, secondaires, poids du corps ?]
export const VARIANTS = Object.fromEntries([
  ['v_curl_poulie', 'Curl à la poulie basse', 'Standing_Biceps_Cable_Curl', ['biceps'], []],
  ['v_curl_halteres', 'Curl aux haltères', 'Dumbbell_Bicep_Curl', ['biceps'], ['avant_bras']],
  ['v_curl_machine', 'Curl à la machine', 'Machine_Bicep_Curl', ['biceps'], []],
  ['v_curl_marteau_poulie', 'Curl marteau à la poulie (corde)', 'Cable_Hammer_Curls_-_Rope_Attachment', ['biceps'], ['avant_bras']],
  ['v_incline_machine', 'Développé incliné à la machine', 'Leverage_Incline_Chest_Press', ['pecs'], ['epaules', 'triceps']],
  ['v_ecarte_incline', 'Écarté incliné à la poulie', 'Incline_Cable_Flye', ['pecs'], ['epaules']],
  ['v_ecarte_halteres', 'Écarté aux haltères', 'Dumbbell_Flyes', ['pecs'], []],
  ['v_ecarte_poulie', 'Écartés à la poulie vis-à-vis', 'Cable_Crossover', ['pecs'], ['epaules']],
  ['v_pec_deck', 'Pec deck', 'Butterfly', ['pecs'], []],
  ['v_triceps_barre', 'Extension triceps à la poulie (barre en V)', 'Triceps_Pushdown_-_V-Bar_Attachment', ['triceps'], []],
  ['v_triceps_corde', 'Extension triceps à la poulie (corde)', 'Triceps_Pushdown_-_Rope_Attachment', ['triceps'], []],
  ['v_triceps_haltere', 'Extension triceps allongé aux haltères', 'Lying_Dumbbell_Tricep_Extension', ['triceps'], []],
  ['v_releve_appui', 'Relevé de genoux en appui sur les avant-bras', 'Knee_Hip_Raise_On_Parallel_Bars', ['abdos'], [], true],
  ['v_releve_allonge', 'Relevé de jambes allongé', 'Flat_Bench_Lying_Leg_Raise', ['abdos'], [], true],
  ['v_crunch_machine', 'Crunch à la machine', 'Ab_Crunch_Machine', ['abdos'], []],
  ['v_crunch_sol', 'Crunch au sol', 'Crunches', ['abdos'], [], true],
  ['v_dead_bug', 'Dead bug (dos au sol, bras et jambe opposés)', 'Dead_Bug', ['abdos'], [], true],
  ['v_tirage_large', 'Tirage vertical, prise large', 'Wide-Grip_Lat_Pulldown', ['grand_dorsal'], ['biceps', 'milieu_dos']],
  ['v_tirage_supination', 'Tirage vertical, paumes vers toi', 'Underhand_Cable_Pulldowns', ['grand_dorsal'], ['biceps', 'milieu_dos']],
  ['v_rowing_machine', 'Rowing à la machine', 'Leverage_Iso_Row', ['milieu_dos'], ['grand_dorsal', 'biceps']],
  ['v_rowing_incline', 'Rowing haltères, poitrine sur banc incliné', 'Dumbbell_Incline_Row', ['milieu_dos'], ['grand_dorsal', 'biceps']],
  ['v_pullover_corde', 'Pull-over à la poulie (corde)', 'Rope_Straight-Arm_Pulldown', ['grand_dorsal'], []],
  ['v_oiseau_machine', 'Oiseau à la machine', 'Reverse_Machine_Flyes', ['epaules_arriere'], ['milieu_dos']],
  ['v_oiseau_poulie', 'Oiseau à la poulie', 'Cable_Rear_Delt_Fly', ['epaules_arriere'], ['milieu_dos']],
  ['v_face_pull', 'Face pull (tirage vers le visage)', 'Face_Pull', ['epaules_arriere'], ['milieu_dos', 'coiffe']],
  ['v_couche_halteres', 'Développé couché aux haltères', 'Dumbbell_Bench_Press', ['pecs'], ['epaules', 'triceps']],
  ['v_couche_machine', 'Développé couché à la machine', 'Machine_Bench_Press', ['pecs'], ['epaules', 'triceps']],
  ['v_dips_machine', 'Dips à la machine', 'Dip_Machine', ['triceps'], ['pecs', 'epaules']],
  ['v_pompes', 'Pompes', 'Pushups', ['pecs'], ['triceps', 'epaules'], true],
  ['v_laterales_poulie', 'Élévations latérales à la poulie, assis', 'Cable_Seated_Lateral_Raise', ['epaules'], []],
  ['v_laterales_assis', 'Élévations latérales, assis', 'Seated_Side_Lateral_Raise', ['epaules'], []],
  ['v_ext_une_jambe', 'Extension de jambe, une jambe à la fois', 'Single-Leg_Leg_Extension', ['quadriceps'], []],
  ['v_presse_serree', 'Presse à cuisses, pieds serrés', 'Narrow_Stance_Leg_Press', ['quadriceps'], ['fessiers', 'ischios']],
  ['v_leg_curl_assis', 'Leg curl assis', 'Seated_Leg_Curl', ['ischios'], []],
  ['v_leg_curl_debout', 'Leg curl debout', 'Standing_Leg_Curl', ['ischios'], []],
  ['v_pont', 'Pont fessier au sol', 'Butt_Lift_Bridge', ['fessiers'], ['ischios'], true],
  ['v_pont_une_jambe', 'Pont fessier sur une jambe', 'Single_Leg_Glute_Bridge', ['fessiers'], ['ischios'], true],
  ['v_mollets_presse', 'Mollets à la presse à cuisses', 'Calf_Press_On_The_Leg_Press_Machine', ['mollets'], []],
  ['v_mollets_assis', 'Mollets assis', 'Seated_Calf_Raise', ['mollets'], []],
].map(([id, name, photo, primary, secondary, body]) => [id, { id, name, photo, primary, secondary, body: !!body }]));

export const PROGRAM = {
  // Le mardi et le vendredi sont échangés à partir de CALENDAR.mix.from (plus bas).
  // Règle : un muscle principal ne revient jamais le lendemain (vérifié par « npm test »).
  // Les clés sont les jours : 1 = lundi … 6 = samedi. Le dimanche (0) = repos.
  1: {
    name: 'Tirage A', focus: 'dos',
    exercises: [
      socle('l_rowing_penche', 'Rowing buste penché à la poulie basse', ['milieu_dos', 'grand_dorsal'], ['biceps', 'epaules_arriere'], 3, 12, 'Seated_Cable_Rows',
        'Buste penché, dos plat. Tire la poignée vers le nombril en serrant les omoplates, puis reviens lentement. La photo montre la version assise.', { start: 12, hint: '12 kg à la poulie' }),
      socle('l_jefferson', 'Jefferson curl avec rotation', ['bas_dos', 'ischios'], ['abdos', 'milieu_dos'], 3, 12, '',
        'Enroule le dos vers le bas, vertèbre par vertèbre, puis déroule. Très lent, sans à-coup, avec la rotation que tu connais.', { start: 10, hint: 'barre de 10 kg' }),
      socle('l_chat_vache', 'Chat-vache sur ballon', ['bas_dos'], ['milieu_dos', 'abdos'], 3, 12, 'Cat_Stretch',
        'Arrondis le dos en soufflant, puis creuse-le doucement en inspirant. La photo montre la version au sol.', { start: 10, hint: 'barre de 10 kg ou ballon de 8 kg' }),
      socle('l_lombaires', 'Extensions lombaires', ['bas_dos'], ['fessiers', 'ischios'], 3, 12, 'Hyperextensions_Back_Extensions',
        'Descends le buste puis remonte jusqu’à être bien droit. Ne te cambre pas en haut.', { start: 5, hint: '5 à 10 kg' }),
      socle('l_squat_bulgare', 'Squat bulgare avec rotation interne', ['quadriceps', 'fessiers'], ['ischios'], 3, 12, 'Split_Squat_with_Dumbbells',
        'Pied arrière surélevé. Descends droit, le talon avant reste au sol.', { start: 8, hint: '8 à 10 kg', side: 'par jambe' }),
      socle('l_pallof', 'Pallof press avec rotation', ['abdos'], ['epaules'], 3, 12, 'Pallof_Press_With_Rotation',
        'De profil par rapport à la poulie : tends les bras devant toi et contrôle la rotation, ventre serré.', { start: 12, hint: '12 kg à la poulie', side: 'par côté' }),
      ex('l_curl_incline', 'Curl incliné aux haltères', ['biceps'], ['avant_bras'], 3, 10, 12, 90, 'Incline_Dumbbell_Curl',
        'Dos sur le banc incliné, bras qui pendent. Plie les coudes sans les avancer, redescends en 2 à 3 secondes.', { hint: 'poids d’un haltère', v: ['v_curl_poulie', 'v_curl_halteres', 'v_curl_machine'] }),
      ex('l_curl_marteau', 'Curl marteau', ['biceps'], ['avant_bras'], 2, 10, 12, 60, 'Hammer_Curls',
        'Paumes face à face, coudes collés au corps. Monte sans balancer le buste.', { hint: 'poids d’un haltère', v: ['v_curl_marteau_poulie', 'v_curl_halteres'] }),
    ],
  },
  2: {
    name: 'Poussée A', focus: 'épaules, pecs',
    exercises: [
      socle('m_overhead', 'Overhead press aux haltères (développé épaules)', ['epaules'], ['triceps'], 3, 12, 'Dumbbell_Shoulder_Press',
        'Pousse les haltères au-dessus de la tête, ventre serré, sans cambrer. Redescends à hauteur d’oreilles.', { start: 4, hint: '4 kg par main' }),
      socle('m_rot_externe', 'Rotation externe à la poulie', ['coiffe'], ['epaules_arriere'], 2, 12, 'External_Rotation_with_Cable',
        'Coude collé au corps et plié à 90°. Tourne l’avant-bras vers l’extérieur, doucement.', { hint: 'très léger', side: 'par bras' }),
      socle('m_rot_interne', 'Rotation interne à la poulie', ['coiffe'], ['pecs'], 2, 12, 'Cable_Internal_Rotation',
        'Coude collé au corps et plié à 90°. Ramène l’avant-bras vers le ventre, doucement.', { hint: 'très léger', side: 'par bras' }),
      socle('m_omoplates', 'Protraction / rétraction des omoplates', ['milieu_dos', 'trapezes'], ['epaules'], 3, 12, '',
        'Bras tendus : avance les épaules (omoplates écartées), puis recule-les (omoplates serrées). Seules les omoplates bougent.', { hint: 'commence léger' }),
      socle('m_chest_press', 'Chest press aux haltères (développé couché)', ['pecs'], ['epaules', 'triceps'], 3, 12, 'Dumbbell_Bench_Press',
        'Allongé, omoplates serrées. Descends les haltères au niveau de la poitrine, puis pousse.', { start: 4, hint: '2 x 4 kg : note le poids d’un haltère' }),
      socle('m_reverse_fly', 'Reverse fly à la poulie', ['epaules_arriere'], ['milieu_dos'], 3, 12, 'Cable_Rear_Delt_Fly',
        'Bras presque tendus. Ouvre-les vers l’arrière sans hausser les épaules.', { hint: 'très léger' }),
      ex('m_incline', 'Développé incliné aux haltères', ['pecs'], ['epaules', 'triceps'], 3, 8, 12, 120, 'Incline_Dumbbell_Press',
        'Banc à 30° environ. Descends les haltères de chaque côté du haut de la poitrine, puis pousse.', { hint: 'poids d’un haltère', v: ['v_incline_machine', 'v_ecarte_incline'] }),
      ex('m_pec_deck', 'Pec deck (machine à écartés)', ['pecs'], [], 2, 12, 15, 75, 'Butterfly',
        'Dos collé au dossier. Rapproche les bras devant toi, serre 1 seconde, reviens lentement.', { v: ['v_ecarte_poulie', 'v_ecarte_halteres'] }),
      ex('m_triceps_corde', 'Extension triceps à la poulie (corde)', ['triceps'], [], 2, 10, 15, 60, 'Triceps_Pushdown_-_Rope_Attachment',
        'Coudes collés au corps. Tends les bras vers le bas, puis remonte sans bouger les coudes.', { v: ['v_triceps_barre', 'v_triceps_haltere'] }),
    ],
  },
  3: {
    name: 'Jambes A', focus: 'jambes',
    exercises: [
      socle('me_tibial', 'Tibial antérieur (relevés de pointes de pied)', ['tibial'], [], 3, 12, '',
        'Talons au sol, lève les pointes de pied vers toi, puis redescends lentement.', { start: 8, hint: 'haltère de 8 kg' }),
      socle('me_presse', 'Presse à cuisses', ['quadriceps', 'fessiers'], ['ischios', 'mollets'], 3, 12, 'Leg_Press',
        'Bas du dos collé au dossier. Descends sans que le bassin décolle, puis pousse avec les talons.', { hint: 'léger, même charge que la dernière fois' }),
      socle('me_extensions', 'Extensions de genoux', ['quadriceps'], [], 3, 12, 'Leg_Extensions',
        'Tends les jambes, tiens 1 seconde en haut, redescends lentement.', { hint: 'léger, même charge que la dernière fois' }),
      socle('me_flexions', 'Flexions de genoux', ['ischios'], ['mollets'], 3, 12, 'Lying_Leg_Curls',
        'Ramène les talons vers les fesses, hanches collées au banc.', { hint: 'léger, même charge que la dernière fois' }),
      socle('me_fentes', 'Fentes avec rotation', ['quadriceps', 'fessiers'], ['abdos', 'ischios'], 4, null, 'Crossover_Reverse_Lunge',
        '4 tours. Fais la fente, stabilise-toi, puis tourne le buste. Note tes répétitions par tour.', { unit: 'tours', hint: 'avec une charge' }),
      socle('me_mollets', 'Mollets avec un ballon entre les talons', ['mollets'], [], 3, 12, 'Standing_Calf_Raises',
        'Serre le ballon entre les talons et monte sur la pointe des pieds. La photo montre la version à la machine.', { body: true, hint: 'poids du corps' }),
      ex('me_releve', 'Relèvement de jambes suspendu', ['abdos'], [], 3, 10, 15, 60, 'Hanging_Leg_Raise',
        'Suspendu à la barre, monte les jambes sans te balancer. Trop dur ? Plie les genoux.', { body: true, v: ['v_releve_appui', 'v_releve_allonge'] }),
      ex('me_crunch_poulie', 'Crunch à la poulie haute', ['abdos'], [], 3, 10, 15, 60, 'Cable_Crunch',
        'À genoux, enroule le buste pour rapprocher les côtes du bassin. Ne tire pas avec les bras.', { v: ['v_crunch_machine', 'v_crunch_sol'] }),
      ex('me_planche', 'Planche', ['abdos'], ['epaules'], 3, 30, 45, 45, 'Plank',
        'Sur les avant-bras, corps bien droit, fessiers serrés. Arrête si le bas du dos se creuse.', { unit: 's', body: true, v: ['v_dead_bug'] }),
    ],
  },
  4: {
    name: 'Tirage B', focus: 'dos, biceps',
    exercises: [
      ex('j_tirage_vertical', 'Tirage vertical, prise neutre', ['grand_dorsal'], ['biceps', 'milieu_dos'], 4, 8, 12, 120, 'V-Bar_Pulldown',
        'Paumes face à face. Tire la poignée vers le haut de la poitrine en baissant les épaules.', { v: ['v_tirage_large', 'v_tirage_supination'] }),
      ex('j_tirage_horizontal', 'Tirage horizontal à la poulie', ['milieu_dos'], ['grand_dorsal', 'biceps'], 3, 10, 12, 90, 'Seated_Cable_Rows',
        'Assis, dos droit. Tire vers le nombril, serre les omoplates 1 seconde.', { v: ['v_rowing_machine', 'v_rowing_incline'] }),
      ex('j_rowing_haltere', 'Rowing un bras à l’haltère', ['milieu_dos'], ['grand_dorsal', 'biceps'], 3, 8, 12, 90, 'One-Arm_Dumbbell_Row',
        'Une main et un genou sur le banc, dos plat. Monte le coude vers la hanche.', { side: 'par bras', v: ['v_rowing_incline', 'v_rowing_machine'] }),
      ex('j_pullover', 'Pull-over à la poulie, bras tendus', ['grand_dorsal'], ['triceps'], 3, 12, 15, 60, 'Straight-Arm_Pulldown',
        'Bras presque tendus, descends la barre jusqu’aux cuisses sans bouger le buste.', { v: ['v_pullover_corde', 'v_tirage_large'] }),
      ex('j_curl_ez', 'Curl barre EZ (barre coudée)', ['biceps'], ['avant_bras'], 3, 8, 12, 90, 'EZ-Bar_Curl',
        'Coudes fixes le long du corps. Monte la barre sans balancer le dos.', { hint: 'barre comprise', v: ['v_curl_poulie', 'v_curl_machine'] }),
      ex('j_curl_marteau', 'Curl marteau', ['biceps'], ['avant_bras'], 2, 10, 12, 60, 'Hammer_Curls',
        'Paumes face à face, coudes collés au corps. Monte sans balancer le buste.', { hint: 'poids d’un haltère', v: ['v_curl_marteau_poulie', 'v_curl_halteres'] }),
    ],
  },
  5: {
    name: 'Poussée B', focus: 'pecs, épaules, triceps',
    exercises: [
      ex('v_couche', 'Développé couché', ['pecs'], ['epaules', 'triceps'], 4, 6, 10, 150, 'Barbell_Bench_Press_-_Medium_Grip',
        'Omoplates serrées, pieds au sol. Descends la barre sur la poitrine, puis pousse. Demande à quelqu’un de t’assurer.', { hint: 'barre comprise ; commence avec la barre à vide', v: ['v_couche_halteres', 'v_couche_machine'] }),
      ex('v_dips', 'Dips', ['pecs', 'triceps'], ['epaules'], 3, 8, 12, 120, 'Dips_-_Chest_Version',
        'Buste un peu penché en avant. Descends jusqu’à avoir les coudes à 90°, puis pousse. Trop dur ? Prends une variante.', { body: true, v: ['v_dips_machine', 'v_pompes'] }),
      ex('v_ecartes', 'Écartés à la poulie vis-à-vis', ['pecs'], ['epaules'], 3, 12, 15, 75, 'Cable_Crossover',
        'Coudes légèrement pliés. Rapproche les mains devant toi comme pour serrer un arbre.', { hint: 'poids d’un côté', v: ['v_pec_deck', 'v_ecarte_halteres'] }),
      ex('v_laterales', 'Élévations latérales', ['epaules'], [], 4, 12, 20, 60, 'Side_Lateral_Raise',
        'Monte les bras sur les côtés jusqu’à hauteur d’épaules, sans élan.', { hint: 'poids d’un haltère', v: ['v_laterales_poulie', 'v_laterales_assis'] }),
      ex('v_oiseau', 'Oiseau aux haltères', ['epaules_arriere'], ['milieu_dos'], 3, 12, 20, 60, 'Reverse_Flyes',
        'Buste appuyé sur un banc incliné. Ouvre les bras sur les côtés, coudes un peu pliés.', { hint: 'poids d’un haltère', v: ['v_oiseau_machine', 'v_oiseau_poulie', 'v_face_pull'] }),
      ex('v_barre_front', 'Barre au front', ['triceps'], ['avant_bras'], 3, 10, 12, 75, 'EZ-Bar_Skullcrusher',
        'Allongé, coudes fixes. Descends la barre vers le front en contrôlant, puis tends les bras.', { hint: 'barre comprise', v: ['v_triceps_corde', 'v_triceps_haltere'] }),
    ],
  },
  6: {
    name: 'Jambes B', focus: 'jambes, mollets, abdos',
    exercises: [
      ex('s_extension', 'Extension de jambes à la machine', ['quadriceps'], [], 3, 12, 15, 75, 'Leg_Extensions',
        'Tends les jambes, tiens 1 seconde en haut, redescends lentement.', { v: ['v_ext_une_jambe'] }),
      ex('s_presse', 'Presse à cuisses', ['quadriceps'], ['fessiers', 'ischios'], 3, 10, 12, 120, 'Leg_Press',
        'Bas du dos collé au dossier. Descends sans que le bassin décolle, puis pousse avec les talons.', { v: ['v_presse_serree', 'v_ext_une_jambe'] }),
      ex('s_leg_curl', 'Leg curl allongé', ['ischios'], ['mollets'], 3, 10, 15, 75, 'Lying_Leg_Curls',
        'Ramène les talons vers les fesses, hanches collées au banc.', { v: ['v_leg_curl_assis', 'v_leg_curl_debout'] }),
      ex('s_hip_thrust', 'Hip thrust (poussée de hanches)', ['fessiers'], ['ischios'], 3, 8, 12, 120, 'Barbell_Hip_Thrust',
        'Haut du dos sur le banc, barre sur les hanches avec une mousse. Monte le bassin, serre les fesses, sans cambrer.', { hint: 'barre comprise', v: ['v_pont', 'v_pont_une_jambe'] }),
      ex('s_mollets', 'Mollets debout', ['mollets'], [], 4, 10, 15, 60, 'Standing_Calf_Raises',
        'Monte sur la pointe des pieds, tiens 1 seconde, descends le talon sous la marche. Si la machine appuie trop sur tes épaules, prends la variante à la presse.', { v: ['v_mollets_presse', 'v_mollets_assis'] }),
      ex('s_crunch_inverse', 'Crunch inversé', ['abdos'], [], 3, 12, 15, 45, 'Reverse_Crunch',
        'Allongé sur le dos, ramène les genoux vers la poitrine en décollant le bassin.', { body: true, v: ['v_releve_allonge', 'v_releve_appui'] }),
    ],
  },
};

// ---- Souplesse : une routine à part, sans charge, à faire quand tu veux ----
// [nom, zone, secondes, 'cote' = gauche puis droite ou 'fois' = tenu plusieurs fois, nombre, dossier de photos, consigne]
export const STRETCH = {
  goal: 3, // fois par semaine
  list: [
    ['Dos de chat', 'dos', 45, 'fois', 1, 'Cat_Stretch', 'À quatre pattes. Arrondis doucement le dos en soufflant, puis reviens à plat en inspirant. Lent, sans forcer.'],
    ['Posture de l’enfant', 'dos, hanches', 45, 'fois', 1, 'Childs_Pose', 'Assieds-toi vers les talons, bras loin devant, front vers le sol. Respire dans le dos.'],
    ['Arrière de la cuisse, allongé', 'ischios', 30, 'cote', 2, 'Hamstring_Stretch', 'Allongé sur le dos, une serviette sous le pied. Monte la jambe presque tendue, bas du dos posé au sol.'],
    ['Mollets contre un mur', 'mollets', 30, 'cote', 1, 'Calf_Stretch_Hands_Against_Wall', 'Mains au mur, jambe arrière tendue, talon collé au sol, pied droit devant.'],
    ['Avant de la hanche', 'hanches', 30, 'cote', 1, 'Kneeling_Hip_Flexor', 'Un genou au sol, serre la fesse, puis avance le bassin. Ne cambre pas le dos.'],
    ['Avant de la cuisse, sur le côté', 'quadriceps', 30, 'cote', 1, 'On_Your_Side_Quad_Stretch', 'Couché sur le côté, attrape la cheville et rapproche le talon de la fesse. Ne cambre pas.'],
    ['Fessiers, allongé', 'fessiers', 30, 'cote', 1, 'Ankle_On_The_Knee', 'Sur le dos, une cheville sur l’autre genou. Tire la cuisse vers toi, tête posée au sol.'],
    ['Intérieur des cuisses, assis', 'adducteurs', 30, 'fois', 2, 'The_Straddle', 'Jambes écartées, dos long. Penche-toi depuis les hanches. Plie un peu les genoux ou assieds-toi sur un coussin si ça tire trop.'],
    ['Pecs et épaules, avec un bâton', 'pecs, épaules', 30, 'fois', 1, 'Chest_And_Front_Of_Shoulder_Stretch', 'Un manche à balai, mains très écartées. Monte-le lentement au-dessus de la tête, bras tendus, et redescends devant.'],
    ['Toucher ses orteils', 'ischios, dos', 30, 'fois', 2, 'Standing_Toe_Touches', 'Genoux un peu pliés. Pousse les fesses en arrière et laisse descendre les mains, sans à-coup. Remonte en pliant les genoux.'],
  ].map(([name, zone, sec, kind, n, photo, cue]) => ({
    name, zone, sec, photo, cue, side: kind === 'cote',
    holds: Array.from({ length: n }, () => (kind === 'cote' ? ['Côté gauche', 'Côté droit'] : [''])).flat(),
  })),
};

export const CALENDAR = {
  start: '2026-12-28',           // lundi de la semaine 1
  weeks: 17,
  // À partir de cette date, une séance de base sur deux : mardi et vendredi échangent leur séance.
  // Chaque groupe de muscles garde 3 jours entre ses deux séances.
  mix: { from: '2027-01-04', swap: { 2: 5, 5: 2 } },
  adaptation: [1, 2],
  decharge: [7, 12, 17],         // toutes les autres semaines = construction
  holidays: ['2027-01-01', '2027-03-29'],
  measures: ['2026-12-28', '2027-01-10', '2027-01-24', '2027-02-07', '2027-02-21',
    '2027-03-07', '2027-03-21', '2027-04-04', '2027-04-18', '2027-04-25'],
};
