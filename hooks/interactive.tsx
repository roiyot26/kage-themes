import type { ElementConstructor, RenderElement, ShaderProps } from 'claude-code'

import type { ShaderScene } from './themes'

/**
 * Lays a theme's shader over its still Svg, or answers the scene alone where no shader plays.
 *
 * `still` goes under the shader; `alone` is what shows where there is none: a Claude Code from before shaders gives no
 * Shader, and the caller passes none on a surface that plays no shader (a phone shows a Shader's still alone, and a
 * still made to sit under one would stand frozen there). A theme with no shader gets `alone` back.
 *
 * A new scene needs its name in `ShaderScene` and a case of its own here: the type checker refuses a name with no case,
 * and where no checker ran such a theme shows its scene alone.
 * Claude Code finds shader files by reading this source, and takes only a `module` written as a string in an element
 * named `Shader`: a path from a list, or a renamed parameter, leaves the Svg showing alone.
 */
export function overShader(
  Shader: ElementConstructor<ShaderProps> | undefined,
  shader: ShaderScene | undefined,
  still: RenderElement,
  alone: RenderElement,
): RenderElement {
  if (Shader === undefined || shader === undefined) {
    return alone
  }

  switch (shader) {
    case 'kage-sumi':
      return <Shader module="./scenes/kage-sumi/scene.ts">{still}</Shader>
  }

  // Reached only by a name with no case above, which the type checker refuses on this line.
  shader satisfies never

  return alone
}
