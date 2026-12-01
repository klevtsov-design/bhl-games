# Шрифт и типографика

В исходных иллюстрациях надписи не набраны одним готовым шрифтом: это стилизованный hand-lettering с контуром, тенью и ручной коррекцией форм. Для HTML/CSS-версии игры предлагаю использовать:

- Заголовки и крупные игровые надписи: `Russo One`, uppercase.
- Кнопки, счёт и HUD: `Montserrat ExtraBold Italic`.
- Небольшие подписи: `Montserrat SemiBold`.

```css
@import url('https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,600;0,800;1,800&family=Russo+One&display=swap');

:root {
  --font-display: 'Russo One', sans-serif;
  --font-ui: 'Montserrat', sans-serif;
}
```

Для визуального приближения к макетам нужны белая или лаймовая заливка, тёмно-синий внешний stroke, тонкий белый внутренний контур и мягкая cyan/lime glow-тень. Важные заголовки лучше оставить отдельными SVG/PNG-слоями, если требуется полностью повторить рукописную форму.
