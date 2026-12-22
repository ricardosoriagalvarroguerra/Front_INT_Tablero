// Nombres de socios comerciales que no están en el catálogo del tablero (códigos M49 de la ONU).
export const M49: Record<string, string> = {
  '842': 'Estados Unidos', '344': 'Hong Kong', '699': 'India', '490': 'Otros Asia (Taiwán)', '757': 'Suiza', '251': 'Francia',
  '579': 'Noruega', '56': 'Bélgica', '40': 'Austria', '203': 'Chequia', '372': 'Irlanda', '620': 'Portugal', '208': 'Dinamarca',
  '554': 'Nueva Zelanda', '516': 'Namibia', '508': 'Mozambique', '72': 'Botsuana', '716': 'Zimbabue', '894': 'Zambia', '591': 'Panamá',
  '320': 'Guatemala', '188': 'Costa Rica', '214': 'Rep. Dominicana', '12': 'Argelia', '504': 'Marruecos', '643': 'Rusia', '50': 'Bangladés',
  '586': 'Pakistán', '784': 'Emiratos Árabes', '792': 'Turquía', '348': 'Hungría', '642': 'Rumania', '300': 'Grecia', '246': 'Finlandia',
};
export const socio = (nombre: string) => {
  const m = nombre.match(/^M49\s+0*(\d+)$/);
  return m ? M49[m[1]] ?? `Socio ${m[1]}` : nombre;
};
