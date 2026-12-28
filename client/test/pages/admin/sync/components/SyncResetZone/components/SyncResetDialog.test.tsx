import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import SyncResetDialog from '../../../../../../../src/pages/admin/sync/components/SyncResetZone/components/SyncResetDialog.tsx'
import SyncResetZone from '../../../../../../../src/pages/admin/sync/components/SyncResetZone/SyncResetZone.tsx'

// DOM이 없어, 그리는 도중에 컴포넌트를 함수로 불러 돌려준 요소의 이벤트를 직접 부른다

type Props = Record<string, any>

/** type인 요소를 모두 찾는다. */
function findAll(node: ReactNode, type: unknown): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, type))
  if (!isValidElement<Props>(node)) return []
  return [...(node.type === type ? [node] : []), ...findAll(node.props.children, type)]
}

/**
 * render를 그리고 마지막으로 돌려준 요소를 반환한다.
 * act는 처음 한 번만 부르며, 그 안에서 상태를 바꾸면 다시 그린 결과가 반환된다.
 */
function draw(render: () => ReactElement, act?: (tree: ReactElement) => void): ReactElement {
  let tree!: ReactElement
  let acted = false
  function Probe() {
    tree = render()
    if (act && !acted) {
      acted = true
      act(tree)
    }
    return null
  }
  renderToStaticMarkup(<Probe />)
  return tree
}

describe('동기화 초기화 경고 창', () => {
  it.each([
    ['', true],
    ['초기', true],
    ['초기화 ', true],
    ['초기화', false],
  ])('%j를 입력하면 실행 버튼의 disabled는 %s다', (input, disabled) => {
    const tree = draw(
      () => SyncResetDialog({ onConfirm: () => {}, onCancel: () => {} }),
      (first) => findAll(first, 'input')[0].props.onChange({ target: { value: input } }),
    )

    const submit = findAll(tree, 'button').find((button) => button.props.type === 'submit')!
    expect(submit.props.disabled).toBe(disabled)
  })

  it.each([
    ['', 0, 1],
    ['confirm', 1, 0],
  ])('창이 returnValue %j로 닫히면 확인 %i번, 취소 %i번이다', (returnValue, confirmed, cancelled) => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    const tree = draw(() => SyncResetDialog({ onConfirm, onCancel }))

    findAll(tree, 'dialog')[0].props.onClose({ currentTarget: { returnValue } })

    expect(onConfirm).toHaveBeenCalledTimes(confirmed)
    expect(onCancel).toHaveBeenCalledTimes(cancelled)
  })

  it('버튼을 눌러 연 창에서 취소하면 초기화를 부르지 않고, 확인해야 부른다', () => {
    const onReset = vi.fn()
    const tree = draw(
      () => SyncResetZone({ running: false, resetting: false, result: null, error: null, onReset }),
      (first) => findAll(first, 'button')[0].props.onClick(),
    )
    const [dialog] = findAll(tree, SyncResetDialog)

    dialog.props.onCancel()
    expect(onReset).not.toHaveBeenCalled()

    dialog.props.onConfirm()
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
