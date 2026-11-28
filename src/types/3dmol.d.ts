declare module "3dmol" {
  export type Viewer = {
    clear: () => void;
    addModel: (data: string, format: string) => unknown;
    setStyle: (sel: object, style: object) => void;
    zoomTo: () => void;
    render: () => void;
    rotate: (angle: number, axis: string) => void;
  };

  export function createViewer(
    element: HTMLElement,
    config?: object,
  ): Viewer;

  const $3Dmol: {
    createViewer: typeof createViewer;
  };

  export default $3Dmol;
}
