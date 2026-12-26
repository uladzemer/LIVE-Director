import * as T from "three";
// Reuse one depth buffer for isolated close-ups. The circle of confusion
// grows with distance from the plane of focus. Neighbouring foreground
// samples are rejected, keeping hair and faces sharp against the LED wall.
export function portraitLens(renderer) {
  const w = renderer.domElement.width,
    h = renderer.domElement.height;
  const target = new T.WebGLRenderTarget(w, h, {
    depthTexture: new T.DepthTexture(w, h),
    samples: Math.min(4, renderer.capabilities.maxSamples),
    colorSpace: T.SRGBColorSpace,
  });
  const uniforms = {
    image: { value: target.texture },
    depth: { value: target.depthTexture },
    size: { value: new T.Vector2(w, h) },
    limit: { value: new T.Vector2() },
    near: { value: 0.07 },
    far: { value: 140 },
    focus: { value: 5 },
    aperture: { value: 0 },
    band: { value: 0.25 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
   uniform sampler2D image,depth;
   uniform vec2 size,limit;
   uniform float near,far,focus,aperture,band;
   float distanceAt(vec2 at){
    float d=texture2D(depth,at).x;
    return near*far/(far-d*(far-near));
   }
   void main(){
    vec2 at=gl_FragCoord.xy/size;
    float dist=distanceAt(at);
    float radius=min(max(0.,abs(dist-focus)-band)/dist*aperture,limit.y*0.032);
    vec3 value=texture2D(image,at).rgb;
    float weight=1.;
    if(radius>.52){
     vec2 rot=vec2(.61,.7924);
     for(int i=0;i<18;i++){
      vec2 offset=rot*sqrt((float(i)+.5)/18.)*radius;
      vec2 pos=clamp(floor(gl_FragCoord.xy+offset)+.5,vec2(.5),limit-.5)/size;
      float nearSample=distanceAt(pos);
      // MSAA resolves colour and depth independently at a silhouette.
      // Avoid sampling partly covered pixels into the out-of-focus LED wall.
      if(radius>2.){
       vec2 inset=sign(offset)/size;
       nearSample=min(nearSample,min(distanceAt(pos+inset),distanceAt(pos-inset)));
      }
      float accept=smoothstep(-.32,-.02,nearSample-dist);
      value+=texture2D(image,pos).rgb*accept;
      weight+=accept;
      rot=mat2(-.73737,.67549,-.67549,-.73737)*rot;
     }
    }
    vec2 p=(gl_FragCoord.xy/limit-.5)*2.;
    gl_FragColor=vec4(value/weight*(1.-.082*dot(p,p)),1.);
    #include <colorspace_fragment>
   }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function render(scene, cam, width, height, focus, amount, band) {
    uniforms.band.value = band;
    uniforms.limit.value.set(width, height);
    uniforms.near.value = cam.near;
    uniforms.far.value = cam.far;
    uniforms.focus.value = focus;
    uniforms.aperture.value = height * amount;
    target.viewport.set(0, 0, width, height);
    target.scissor.set(0, 0, width, height);
    target.scissorTest = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(quad, camera);
  }
  render.preload = (scene, cam) => {
    const post = renderer.compileAsync(quad, camera);
    renderer.setRenderTarget(target);
    const materials = renderer.compileAsync(scene, cam);
    renderer.setRenderTarget(null);
    return Promise.all([post, materials]);
  };
  return render;
}
