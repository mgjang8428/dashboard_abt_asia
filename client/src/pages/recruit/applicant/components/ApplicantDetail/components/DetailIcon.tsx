import type { IconName } from '../../../../hooks/boardDisplay.ts'

const paths: Record<IconName, string> = {
  job: 'M5 5h14v16H5zM9 5V3h6v2M12 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8.5 18a3.5 3 0 0 1 7 0',
  skill: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z',
  career: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  date: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  email: 'M3 6h18v12H3zM3 7l9 7 9-7',
  phone: 'M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z',
  salary: 'M4 6l4 12 4-12 4 12 4-12M3 10h18',
  documents: 'M20 11l-8 8a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8',
  pdf: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  again: 'M20 12a8 8 0 1 1-2.5-5.8M20 4v4h-4',
}

/** 상세 칸의 작은 선 아이콘. 이름표가 옆에 있으므로 읽어주지 않는다. */
function DetailIcon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0 text-gray-400"
    >
      <path d={paths[name]} />
    </svg>
  )
}

export default DetailIcon
