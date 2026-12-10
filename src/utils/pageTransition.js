import gsap from "gsap";

let activeScrollTween = null;

export const scrollToTop = (duration = 0.72) => {
  if (typeof window === "undefined") return () => {};

  activeScrollTween?.kill();
  const currentY =
    window.scrollY ||
    document.documentElement.scrollTop ||
    document.body.scrollTop ||
    0;

  if (
    currentY <= 0 ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    window.scrollTo(0, 0);
    activeScrollTween = null;
    return () => {};
  }

  const scrollState = { y: currentY };
  const tween = gsap.to(scrollState, {
    y: 0,
    duration,
    ease: "power3.inOut",
    onUpdate: () => window.scrollTo(0, scrollState.y),
    onComplete: () => {
      window.scrollTo(0, 0);
      if (activeScrollTween === tween) activeScrollTween = null;
    },
  });
  activeScrollTween = tween;

  return () => {
    if (activeScrollTween === tween) activeScrollTween = null;
    tween.kill();
  };
};

export const pageTransition = (page, curtain) => {
  if (!page || !curtain) return () => {};

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    gsap.set(page, { clearProps: "opacity,visibility,transform" });
    gsap.set(curtain, { autoAlpha: 0, scaleY: 0 });
    return () => {};
  }

  const timeline = gsap.timeline({
    defaults: { overwrite: "auto" },
    onComplete: () => {
      gsap.set(page, { clearProps: "opacity,visibility,transform" });
      gsap.set(curtain, { autoAlpha: 0, scaleY: 0 });
    },
  });

  timeline
    .set(curtain, {
      autoAlpha: 1,
      scaleY: 0,
      transformOrigin: "top",
    })
    .set(page, { autoAlpha: 0, y: 14 })
    .to(curtain, {
      scaleY: 1,
      duration: 0.34,
      ease: "power3.inOut",
    })
    .set(curtain, { transformOrigin: "bottom" })
    .to(curtain, {
      scaleY: 0,
      duration: 0.48,
      ease: "power3.inOut",
    })
    .to(
      page,
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.46,
        ease: "power3.out",
      },
      "<0.08",
    );

  return () => timeline.kill();
};
