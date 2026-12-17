package de.onlyweather.app.widget;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;

import java.util.Random;

/**
 * Malt den Hintergrund des Widgets passend zum Wetter: Himmel, Sonne mit Lichthof, plastische
 * Wolken, Nebelschwaden, Regen, Schnee, Blitze, Mond und Sterne.
 *
 * Alles wird mit Verläufen auf ein Canvas gezeichnet, es gibt keine Bilddateien. Der Zufall ist
 * fest an Wettercode und Größe gebunden, damit das Bild bei jeder Aktualisierung gleich bleibt.
 * Unten wird leicht abgedunkelt, damit weiße Schrift und Temperaturkurve lesbar bleiben.
 */
final class WidgetBackground {
    private WidgetBackground() {}

    enum Scene { CLEAR, FEW_CLOUDS, PARTLY_CLOUDY, OVERCAST, FOG, DRIZZLE, RAIN, HEAVY_RAIN, SNOW, STORM }

    static Scene scene(int code) {
        if (code == 0) return Scene.CLEAR;
        if (code == 1) return Scene.FEW_CLOUDS;
        if (code == 2) return Scene.PARTLY_CLOUDY;
        if (code == 3) return Scene.OVERCAST;
        if (code == 45 || code == 48) return Scene.FOG;
        if (code >= 51 && code <= 57) return Scene.DRIZZLE;
        if ((code >= 71 && code <= 77) || code == 85 || code == 86) return Scene.SNOW;
        if (code >= 95) return Scene.STORM;
        if (code == 65 || code == 67 || code == 82) return Scene.HEAVY_RAIN;
        return Scene.RAIN;
    }

    /**
     * @param w      Breite in Pixeln
     * @param h      Höhe in Pixeln
     * @param dp     Pixel pro dp
     * @param radius Eckenradius in Pixeln
     */
    static Bitmap render(int code, boolean isDay, int w, int h, float dp, float radius) {
        Bitmap bmp = Bitmap.createBitmap(Math.max(1, w), Math.max(1, h), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        Path clip = new Path();
        clip.addRoundRect(new RectF(0, 0, w, h), radius, radius, Path.Direction.CW);
        c.clipPath(clip);
        new Painter(c, w, h, dp, isDay, new Random(code * 7919L + w * 31L + h)).paint(scene(code));
        return bmp;
    }

    private static final class Painter {
        final Canvas c;
        final float w;
        final float h;
        final float dp;
        final boolean day;
        final Random rnd;
        final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);

        Painter(Canvas c, int w, int h, float dp, boolean day, Random rnd) {
            this.c = c;
            this.w = w;
            this.h = h;
            this.dp = dp;
            this.day = day;
            this.rnd = rnd;
        }

        void paint(Scene s) {
            switch (s) {
                case CLEAR:
                    if (day) {
                        sky(0xFF1F63C6, 0xFF3D8AE0, 0xFF8EC3F0);
                        sun(w * 0.58f, h * 0.10f, 1f);
                    } else {
                        nightSky(true);
                    }
                    break;
                case FEW_CLOUDS:
                    if (day) {
                        sky(0xFF2468C8, 0xFF4691E2, 0xFF96C7F0);
                        sun(w * 0.58f, h * 0.10f, 1f);
                    } else {
                        nightSky(true);
                    }
                    cumulus(w * 0.22f, h * 0.70f, w * 0.30f, 0.85f);
                    cumulus(w * 0.62f, h * 0.88f, w * 0.22f, 0.75f);
                    break;
                case PARTLY_CLOUDY:
                    if (day) {
                        sky(0xFF2F6DBF, 0xFF5393D8, 0xFFA2C8EA);
                        sun(w * 0.58f, h * 0.10f, 0.9f);
                    } else {
                        nightSky(true);
                    }
                    cumulus(w * 0.95f, h * 0.36f, w * 0.30f, 0.9f);
                    cumulus(w * 0.18f, h * 0.55f, w * 0.42f, 1f);
                    cumulus(w * 0.62f, h * 0.86f, w * 0.50f, 1f);
                    break;
                case OVERCAST:
                    if (day) sky(0xFF5D6D80, 0xFF7D8B9C, 0xFF9CA7B4);
                    else sky(0xFF161C27, 0xFF232B38, 0xFF323B4A);
                    stratus(4, day ? 0x66E9EDF2 : 0x334A5568, day ? 0x55465566 : 0x55090C12);
                    if (day) {
                        cumulus(w * 0.20f, h * 0.50f, w * 0.60f, 0.6f, 0xFF5E6B7C, 0xFFA9B3C0, 0xFFC9D0D9);
                        cumulus(w * 0.82f, h * 0.78f, w * 0.65f, 0.6f, 0xFF5E6B7C, 0xFFA9B3C0, 0xFFC9D0D9);
                    } else {
                        cumulus(w * 0.20f, h * 0.50f, w * 0.60f, 0.6f, 0xFF0E121A, 0xFF2E3644, 0xFF3E4858);
                        cumulus(w * 0.82f, h * 0.78f, w * 0.65f, 0.6f, 0xFF0E121A, 0xFF2E3644, 0xFF3E4858);
                    }
                    break;
                case FOG:
                    if (day) sky(0xFF7B8794, 0xFF96A1AC, 0xFFB0B8C0);
                    else sky(0xFF1E242C, 0xFF2D343E, 0xFF3D4550);
                    if (day) glow(w * 0.58f, h * 0.10f, h * 0.55f, 0xFFFFF6E0, 0.35f);
                    fog(day ? 0xFFEEF1F4 : 0xFF6E7884);
                    break;
                case DRIZZLE:
                    if (day) sky(0xFF4F5D6E, 0xFF6B7888, 0xFF8692A0);
                    else sky(0xFF131820, 0xFF1F2630, 0xFF2C3440);
                    stratus(4, day ? 0x55DDE3EA : 0x2A4A5568, 0x55000000);
                    rain(0.45f, 0.35f, 14);
                    haze(day ? 0x44C8D0D8 : 0x33445060);
                    break;
                case RAIN:
                    if (day) sky(0xFF3E4A5A, 0xFF566475, 0xFF6F7C8C);
                    else sky(0xFF0F131A, 0xFF1A2029, 0xFF262D38);
                    stratus(5, day ? 0x4AD0D7E0 : 0x264A5568, 0x66000000);
                    rain(1f, 0.55f, 20);
                    haze(day ? 0x3AB8C2CC : 0x2A3A4654);
                    break;
                case HEAVY_RAIN:
                    if (day) sky(0xFF323C4A, 0xFF465262, 0xFF5D6979);
                    else sky(0xFF0B0E14, 0xFF151A22, 0xFF20262F);
                    stratus(5, day ? 0x40C4CCD6 : 0x224A5568, 0x77000000);
                    rain(1.9f, 0.7f, 24);
                    haze(day ? 0x44A8B2BE : 0x30344050);
                    break;
                case SNOW:
                    if (day) sky(0xFF62738A, 0xFF8090A4, 0xFFA8B4C2);
                    else sky(0xFF161C28, 0xFF242C3A, 0xFF343D4C);
                    stratus(4, day ? 0x55EEF2F6 : 0x2A5A6578, 0x40000000);
                    snow();
                    haze(day ? 0x40E4EAF0 : 0x26607080);
                    break;
                case STORM:
                    sky(day ? 0xFF262838 : 0xFF0C0C16, day ? 0xFF3A3D52 : 0xFF161827, day ? 0xFF4E5268 : 0xFF222538);
                    stratus(5, day ? 0x30B8BCD0 : 0x1C5A5E78, 0x88000000);
                    lightning();
                    haze(day ? 0x664E5268 : 0x66222538);
                    rain(1.5f, 0.6f, 22);
                    break;
            }
            scrim();
        }

        // -----------------------------------------------------------------------------------------
        // Himmel

        void sky(int top, int middle, int bottom) {
            paint.setShader(new LinearGradient(0, 0, 0, h, new int[]{top, middle, bottom},
                    new float[]{0f, 0.55f, 1f}, Shader.TileMode.CLAMP));
            c.drawRect(0, 0, w, h, paint);
            paint.setShader(null);
        }

        void nightSky(boolean clear) {
            sky(0xFF070D1E, 0xFF0F1B38, 0xFF1F3158);
            // Schwaches Leuchten am Horizont (Stadtlicht, Restlicht)
            paint.setShader(new LinearGradient(0, h * 0.6f, 0, h, 0x00405A8A, 0x40506A98, Shader.TileMode.CLAMP));
            c.drawRect(0, h * 0.6f, w, h, paint);
            paint.setShader(null);
            if (clear) {
                stars();
                moon(w * 0.58f, h * 0.13f);
            }
        }

        void stars() {
            int n = Math.round(w * h / (dp * dp) / 420f);
            paint.setStyle(Paint.Style.FILL);
            for (int i = 0; i < n; i++) {
                float x = rnd.nextFloat() * w;
                float y = (float) Math.pow(rnd.nextFloat(), 1.3) * h * 0.9f;
                float r = (0.35f + rnd.nextFloat() * rnd.nextFloat() * 0.9f) * dp;
                float a = 0.25f + rnd.nextFloat() * 0.75f;
                a *= 1f - y / h * 0.6f; // zum Horizont hin blasser
                if (r > 0.95f * dp) glow(x, y, r * 5, 0xFFCFE0FF, a * 0.35f);
                paint.setColor(alpha(rnd.nextInt(5) == 0 ? 0xFFFFE9C8 : 0xFFFFFFFF, a));
                c.drawCircle(x, y, r, paint);
            }
        }

        void moon(float x, float y) {
            float r = 13 * dp;
            glow(x, y, r * 9, 0xFFB9CCF2, 0.22f);
            glow(x, y, r * 2.6f, 0xFFE8EEFF, 0.30f);
            paint.setShader(new RadialGradient(x - r * 0.35f, y - r * 0.35f, r * 1.4f,
                    new int[]{0xFFFFFDF2, 0xFFF1EEDF, 0xFFD3D2C8}, new float[]{0f, 0.6f, 1f}, Shader.TileMode.CLAMP));
            c.drawCircle(x, y, r, paint);
            paint.setShader(null);
            // Mare: dunklere, weiche Flecken
            float[][] maria = {{-0.30f, -0.20f, 0.32f}, {0.22f, -0.32f, 0.22f}, {0.10f, 0.25f, 0.30f}, {-0.25f, 0.35f, 0.16f}};
            for (float[] m : maria) glow(x + m[0] * r, y + m[1] * r, m[2] * r, 0xFF8E8C86, 0.35f);
        }

        void sun(float x, float y, float strength) {
            float big = Math.max(w, h);
            // Weiter, warmer Lichthof, der den Himmel aufhellt
            glow(x, y, big * 0.95f, 0xFFFFF2D0, 0.42f * strength);
            glow(x, y, big * 0.42f, 0xFFFFF6E2, 0.50f * strength);
            glow(x, y, 46 * dp, 0xFFFFFFFF, 0.75f * strength);
            // Strahlen
            c.save();
            c.translate(x, y);
            int rays = 14;
            for (int i = 0; i < rays; i++) {
                float len = (0.30f + rnd.nextFloat() * 0.45f) * big;
                float wid = (0.025f + rnd.nextFloat() * 0.03f);
                c.save();
                c.rotate(360f / rays * i + rnd.nextFloat() * 12f);
                Path ray = new Path();
                ray.moveTo(0, 0);
                ray.lineTo(len, -len * wid);
                ray.lineTo(len, len * wid);
                ray.close();
                paint.setShader(new LinearGradient(0, 0, len, 0, alpha(0xFFFFFFFF, 0.16f * strength), 0x00FFFFFF,
                        Shader.TileMode.CLAMP));
                c.drawPath(ray, paint);
                c.restore();
            }
            paint.setShader(null);
            c.restore();
            // Sonnenscheibe
            float r = 14 * dp;
            paint.setShader(new RadialGradient(x, y, r, new int[]{0xFFFFFFFF, 0xFFFFFFFF, 0xFFFFF4C8, 0x00FFF0B0},
                    new float[]{0f, 0.55f, 0.8f, 1f}, Shader.TileMode.CLAMP));
            c.drawCircle(x, y, r, paint);
            paint.setShader(null);
            // Linsenreflexe auf der Linie von der Sonne durch die Mitte
            float dx = w * 0.5f - x;
            float dy = h * 0.5f - y;
            float[][] flares = {{0.7f, 9f, 0.10f}, {1.15f, 5f, 0.14f}, {1.45f, 16f, 0.06f}, {1.75f, 4f, 0.12f}};
            for (float[] f : flares) {
                glow(x + dx * f[0], y + dy * f[0], f[1] * dp, 0xFFE8F4FF, f[2] * strength);
            }
        }

        // -----------------------------------------------------------------------------------------
        // Wolken

        /**
         * Haufenwolke: viele weiche Ballen, unten schattig, oben hell. (x, y) ist die Mitte der
         * Wolkenunterseite, width ihre Breite.
         */
        void cumulus(float x, float y, float width, float opacity) {
            if (day) cumulus(x, y, width, opacity, 0xFF97A3B4, 0xFFF4F6F9, 0xFFFFFFFF);
            else cumulus(x, y, width, opacity, 0xFF1A2130, 0xFF4E5A70, 0xFF8D9DBA);
        }

        /** Haufenwolke in eigenen Farben: Schattenseite, Körper, angestrahlte Kanten. */
        void cumulus(float x, float y, float width, float opacity, int shadow, int body, int rim) {
            int n = 34;
            float[] px = new float[n];
            float[] py = new float[n];
            float[] pr = new float[n];
            for (int i = 0; i < n; i++) {
                float t = rnd.nextFloat() * 2 - 1;
                float dome = (float) Math.sqrt(Math.max(0, 1 - t * t));
                pr[i] = width * (0.06f + 0.09f * rnd.nextFloat()) * (0.5f + 0.5f * dome);
                px[i] = x + t * width * 0.45f;
                // Oben gewölbt, unten flach: Ballen höher setzen, je weiter innen sie liegen
                py[i] = y - pr[i] * 0.5f - (float) Math.pow(rnd.nextFloat(), 0.7) * dome * width * 0.26f;
            }
            // Flache, dunklere Unterseite
            ellipse(x, y - width * 0.02f, width * 0.5f, width * 0.07f, shadow, 0.9f * opacity);
            for (int i = 0; i < n; i++) puff(px[i], py[i] + pr[i] * 0.35f, pr[i] * 1.15f, shadow, 0.7f * opacity);
            for (int i = 0; i < n; i++) {
                // Licht kommt von oben: höher liegende Ballen sind heller
                float lift = Math.min(1f, (y - py[i]) / (width * 0.28f));
                puff(px[i] - pr[i] * 0.08f, py[i] - pr[i] * 0.15f, pr[i] * 0.95f, body, (0.45f + 0.45f * lift) * opacity);
            }
            for (int i = 0; i < n; i++) {
                if (py[i] < y - width * 0.12f) puff(px[i] - pr[i] * 0.15f, py[i] - pr[i] * 0.4f, pr[i] * 0.55f, rim, 0.55f * opacity);
            }
        }

        /** Weicher, runder Wolkenballen. */
        void puff(float x, float y, float r, int color, float a) {
            paint.setShader(new RadialGradient(x, y, r,
                    new int[]{alpha(color, a), alpha(color, a * 0.85f), alpha(color, a * 0.35f), alpha(color, 0)},
                    new float[]{0f, 0.45f, 0.78f, 1f}, Shader.TileMode.CLAMP));
            c.drawCircle(x, y, r, paint);
            paint.setShader(null);
        }

        /** Flache, breite Wolkenschichten, die von oben nach unten dünner werden. */
        void stratus(int layers, int light, int dark) {
            for (int l = 0; l < layers; l++) {
                float y = h * (0.02f + 0.75f * l / layers) + rnd.nextFloat() * h * 0.08f;
                int pieces = 4 + rnd.nextInt(3);
                for (int i = 0; i < pieces; i++) {
                    float cx = (i + rnd.nextFloat()) / pieces * w * 1.2f - w * 0.1f;
                    float rw = w * (0.25f + rnd.nextFloat() * 0.25f);
                    float rh = h * (0.10f + rnd.nextFloat() * 0.10f);
                    float fade = 1f - 0.55f * l / layers;
                    ellipse(cx, y + rh * 0.45f, rw, rh, dark, fade);
                    ellipse(cx - rw * 0.05f, y, rw * 0.9f, rh * 0.8f, light, fade);
                }
            }
        }

        /** Weiche Ellipse: radialer Verlauf, in x gestreckt. */
        void ellipse(float x, float y, float rx, float ry, int color, float a) {
            float ca = ((color >>> 24) / 255f) * a;
            c.save();
            c.translate(x, y);
            c.scale(rx / ry, 1f);
            paint.setShader(new RadialGradient(0, 0, ry,
                    new int[]{alpha(color, ca), alpha(color, ca * 0.6f), alpha(color, 0)},
                    new float[]{0f, 0.5f, 1f}, Shader.TileMode.CLAMP));
            c.drawCircle(0, 0, ry, paint);
            paint.setShader(null);
            c.restore();
        }

        // -----------------------------------------------------------------------------------------
        // Niederschlag, Nebel, Blitz

        void fog(int color) {
            // Schwaden in mehreren Höhen, unten dichter
            int bands = 9;
            for (int i = 0; i < bands; i++) {
                float t = (i + rnd.nextFloat() * 0.6f) / bands;
                float y = h * (0.05f + t);
                float rx = w * (0.35f + rnd.nextFloat() * 0.4f);
                float ry = h * (0.07f + rnd.nextFloat() * 0.07f);
                float x = rnd.nextFloat() * w;
                ellipse(x, y, rx, ry, color, 0.30f + 0.40f * t);
                ellipse(x + w * 0.5f * (rnd.nextBoolean() ? 1 : -1), y + ry * 0.4f, rx * 0.8f, ry * 0.8f, color, 0.2f + 0.3f * t);
            }
            haze(alpha(color, 0.55f));
        }

        /** Dunst, der zum unteren Rand hin zunimmt. */
        void haze(int color) {
            paint.setShader(new LinearGradient(0, h * 0.35f, 0, h, alpha(color, 0), color, Shader.TileMode.CLAMP));
            c.drawRect(0, h * 0.35f, w, h, paint);
            paint.setShader(null);
        }

        /**
         * @param density   Anzahl relativ zu normalem Regen
         * @param intensity Deckkraft der Tropfenspuren
         * @param lengthDp  größte Länge einer Spur in dp
         */
        void rain(float density, float intensity, float lengthDp) {
            int n = Math.round(w * h / (dp * dp) / 260f * density);
            float slant = 0.22f; // leicht schräg, wie bei etwas Wind
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeCap(Paint.Cap.ROUND);
            for (int i = 0; i < n; i++) {
                float depth = rnd.nextFloat(); // 0 = fern, 1 = nah
                float len = (0.35f + 0.65f * depth) * lengthDp * dp;
                float x = rnd.nextFloat() * (w + h * slant) - h * slant * 0.5f;
                float y = rnd.nextFloat() * (h + len) - len;
                float a = intensity * (0.25f + 0.55f * depth);
                paint.setStrokeWidth((0.5f + 0.9f * depth) * dp);
                paint.setShader(new LinearGradient(x, y, x - len * slant, y + len,
                        0x00FFFFFF, alpha(0xFFDDE8F4, a), Shader.TileMode.CLAMP));
                c.drawLine(x, y, x - len * slant, y + len, paint);
            }
            paint.setShader(null);
            paint.setStyle(Paint.Style.FILL);
        }

        void snow() {
            int n = Math.round(w * h / (dp * dp) / 330f);
            for (int i = 0; i < n; i++) {
                float depth = rnd.nextFloat();
                depth = depth * depth;
                float x = rnd.nextFloat() * w;
                float y = rnd.nextFloat() * h;
                if (depth > 0.85f) {
                    // Nahe, unscharfe Flocken
                    float r = (5 + rnd.nextFloat() * 5) * dp;
                    glow(x, y, r, 0xFFFFFFFF, 0.28f);
                } else {
                    float r = (0.8f + 2.4f * depth) * dp;
                    paint.setShader(new RadialGradient(x, y, r * 1.6f,
                            new int[]{alpha(0xFFFFFFFF, 0.95f), alpha(0xFFFFFFFF, 0.7f), 0x00FFFFFF},
                            new float[]{0f, 0.45f, 1f}, Shader.TileMode.CLAMP));
                    c.drawCircle(x, y, r * 1.6f, paint);
                }
            }
            paint.setShader(null);
        }

        void lightning() {
            float x = w * (0.55f + rnd.nextFloat() * 0.1f);
            float y = -h * 0.05f;
            float end = h * 0.62f;
            // Aufleuchten der Wolken um den Einschlag
            glow(x, h * 0.25f, Math.max(w, h) * 0.55f, 0xFFC9C4FF, 0.35f);
            glow(x, h * 0.2f, h * 0.35f, 0xFFF0EEFF, 0.30f);
            Path bolt = new Path();
            bolt.moveTo(x, y);
            Path branch = new Path();
            boolean branched = false;
            float step = h * 0.08f;
            while (y < end) {
                x += (rnd.nextFloat() - 0.45f) * step * 0.9f;
                y += step * (0.6f + rnd.nextFloat() * 0.6f);
                bolt.lineTo(x, y);
                if (!branched && y > h * 0.2f) {
                    branched = true;
                    float bx = x;
                    float by = y;
                    branch.moveTo(bx, by);
                    for (int k = 0; k < 3; k++) {
                        bx += step * (0.4f + rnd.nextFloat() * 0.5f);
                        by += step * (0.5f + rnd.nextFloat() * 0.5f);
                        branch.lineTo(bx, by);
                    }
                }
            }
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeCap(Paint.Cap.ROUND);
            paint.setStrokeJoin(Paint.Join.ROUND);
            float[][] passes = {{9f, 0.10f}, {5f, 0.18f}, {2.4f, 0.55f}, {1.1f, 1f}};
            for (float[] p : passes) {
                paint.setStrokeWidth(p[0] * dp);
                int col = alpha(p[0] < 2 ? 0xFFFFFFFF : 0xFFD8D2FF, p[1]);
                // Unten in den Regen auslaufen lassen
                paint.setShader(new LinearGradient(0, 0, 0, end, new int[]{col, col, alpha(col, 0)},
                        new float[]{0f, 0.6f, 1f}, Shader.TileMode.CLAMP));
                c.drawPath(bolt, paint);
                paint.setStrokeWidth(p[0] * dp * 0.6f);
                c.drawPath(branch, paint);
            }
            paint.setShader(null);
            paint.setStyle(Paint.Style.FILL);
        }

        // -----------------------------------------------------------------------------------------

        /** Leichte Abdunklung oben links (Temperatur) und unten (Stundenteil) für bessere Lesbarkeit. */
        void scrim() {
            paint.setShader(new LinearGradient(0, h * 0.45f, 0, h, 0x00000000, 0x38000000, Shader.TileMode.CLAMP));
            c.drawRect(0, h * 0.45f, w, h, paint);
            paint.setShader(new RadialGradient(0, 0, Math.max(w, h) * 0.45f, 0x26000000, 0x00000000, Shader.TileMode.CLAMP));
            c.drawRect(0, 0, w, h, paint);
            paint.setShader(null);
        }

        void glow(float x, float y, float r, int color, float a) {
            paint.setShader(new RadialGradient(x, y, r,
                    new int[]{alpha(color, a), alpha(color, a * 0.45f), alpha(color, a * 0.12f), alpha(color, 0)},
                    new float[]{0f, 0.25f, 0.6f, 1f}, Shader.TileMode.CLAMP));
            c.drawCircle(x, y, r, paint);
            paint.setShader(null);
        }
    }

    /** Farbe mit neuer Deckkraft (0 bis 1); die Deckkraft der Ausgangsfarbe wird ersetzt. */
    static int alpha(int color, float a) {
        int v = Math.round(Math.max(0f, Math.min(1f, a)) * 255f);
        return (v << 24) | (color & 0x00FFFFFF);
    }
}
