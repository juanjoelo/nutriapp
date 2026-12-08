export const vaninaWhatsApp = 'https://wa.me/5492664588310';

export function bookingWhatsApp(name, when) {
  return (
    vaninaWhatsApp +
    '?text=' +
    encodeURIComponent(
      `Hola Vanina, soy ${name}. Quisiera coordinar un cambio de mi turno del ${when}.`,
    )
  );
}
