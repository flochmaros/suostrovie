// Presvitanie: tenke veci (listy, platno plachiet) prepustia cast slnka aj na odvratenu stranu.
// Kus GLSL sa vklada za #include <lights_fragment_end>. V scene je jedine smerove svetlo (slnko / mesiac) a pocita sa
// posledne, takze directLight tam este drzi jeho smer aj farbu UZ s tienom - netreba dalsi odber tiena.
export const uPresvit = { value: 1 };      // 0 = vypnute (kvalita, hra.vykon('vyp', 'presvit')); meni grafika.js

// farba = vec3 posunu farby (listy do zltozelena), sila = kolko sveta prejde, maska = podmienka v GLSL
export const presvitGLSL = (farba, sila, maska = 'true') => `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  if (uPresvit > 0.0 && ${maska}) {
    float odvr = max(-dot(normal, directLight.direction), 0.0);                                  // slnko svieti na druhu stranu plochy
    float proti = pow(max(dot(-normalize(vViewPosition), directLight.direction), 0.0), 4.0);     // pozeram sa proti slnku
    reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * ${farba} * (odvr * (0.4 + 0.9 * proti) * ${sila.toFixed(3)} * RECIPROCAL_PI * uPresvit);
  }
  #endif`;

// pre obycajny MeshStandardMaterial (plachty)
export function presvitPlatno(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uPresvit = uPresvit;
    sh.fragmentShader = 'uniform float uPresvit;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', presvitGLSL('vec3(1.05, 0.95, 0.72)', 0.75));
  };
  m.customProgramCacheKey = () => 'presvit-platno';
  return m;
}
