(function () {
  class Input {
    constructor(canvas) {
      this.canvas = canvas;
      this.mouse = { x: innerWidth / 2, y: innerHeight / 2 };
      this.leftDown = false;
      this.rightDown = false;
      this.leftReleased = false;
      this.toggleView = false;

      addEventListener("mousemove", (event) => {
        this.mouse.x = event.clientX;
        this.mouse.y = event.clientY;
      });

      canvas.addEventListener("mousedown", (event) => {
        if (event.button === 0) this.leftDown = true;
        if (event.button === 2) this.rightDown = true;
      });

      addEventListener("mouseup", (event) => {
        if (event.button === 0) {
          this.leftDown = false;
          this.leftReleased = true;
        }
        if (event.button === 2) this.rightDown = false;
      });

      canvas.addEventListener("contextmenu", (event) => event.preventDefault());

      addEventListener("keydown", (event) => {
        if (event.key.toLowerCase() === "q") this.toggleView = true;
        if (event.key === " ") event.preventDefault();
      });
    }

    consumeFrame() {
      const frame = {
        mouse: { x: this.mouse.x, y: this.mouse.y },
        leftDown: this.leftDown,
        rightDown: this.rightDown,
        leftReleased: this.leftReleased,
        toggleView: this.toggleView
      };
      this.leftReleased = false;
      this.toggleView = false;
      return frame;
    }
  }

  window.Input = Input;
})();
