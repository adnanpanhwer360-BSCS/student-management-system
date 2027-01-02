// The menus of the three roles, in the same order as the Django sidebars.
export const HOME = { hod: '/hod', teacher: '/teacher', student: '/student' }
export const ROLE_NAMES = { hod: 'HOD', teacher: 'Teacher', student: 'Student' }

export const MENUS = {
  hod: [
    { group: 'Main', items: [{ to: '/hod', label: 'Home', icon: 'fas fa-home' }] },
    {
      group: 'People',
      items: [
        { to: '/hod/teachers', label: 'Manage Teacher', icon: 'fas fa-users' },
        { to: '/hod/students', label: 'Manage Student', icon: 'fas fa-user-graduate' },
        { to: '/hod/promote', label: 'Promote Students', icon: 'fas fa-level-up-alt' },
        { to: '/hod/messages', label: 'Messages', icon: 'far fa-comments', count: 'messages' },
      ],
    },
    {
      group: 'Academics',
      items: [
        { to: '/hod/courses', label: 'Manage Course', icon: 'fas fa-book-open' },
        { to: '/hod/subjects', label: 'Manage Subject', icon: 'fas fa-layer-group' },
        { to: '/hod/sessions', label: 'Manage Session', icon: 'fas fa-calendar' },
        { to: '/hod/attendance', label: 'View Attendance', icon: 'fas fa-calendar-check' },
        { to: '/hod/results', label: 'View Results', icon: 'fas fa-tasks' },
      ],
    },
    {
      group: 'Office',
      items: [
        { to: '/hod/fees', label: 'Fee Management', icon: 'fas fa-wallet' },
        { to: '/hod/leave', label: 'Student Leave', icon: 'far fa-envelope' },
        { to: '/hod/student-feedback', label: 'Student Feedback', icon: 'far fa-comment' },
        { to: '/hod/teacher-feedback', label: 'Teacher Feedback', icon: 'far fa-comment' },
      ],
    },
  ],
  teacher: [
    { group: 'Main', items: [{ to: '/teacher', label: 'Home', icon: 'fas fa-home' }] },
    {
      group: 'Attendance',
      items: [
        { to: '/teacher/take-attendance', label: 'Take Attendance', icon: 'fas fa-calendar-plus' },
        { to: '/teacher/attendance', label: 'View & Update', icon: 'fas fa-calendar-check' },
      ],
    },
    { group: 'Academics', items: [{ to: '/teacher/results', label: 'Results', icon: 'fas fa-tasks' }] },
    { group: 'Requests', items: [{ to: '/teacher/feedback', label: 'Feedback', icon: 'far fa-comment' }] },
    { group: 'People', items: [{ to: '/teacher/messages', label: 'Messages', icon: 'far fa-comments', count: 'messages' }] },
  ],
  student: [
    { group: 'Main', items: [{ to: '/student', label: 'Home', icon: 'fas fa-home' }] },
    {
      group: 'Academics',
      items: [
        { to: '/student/attendance', label: 'My Attendance', icon: 'fas fa-calendar-check' },
        { to: '/student/results', label: 'My Results', icon: 'fas fa-tasks' },
      ],
    },
    { group: 'Office', items: [{ to: '/student/fees', label: 'Fee History', icon: 'fas fa-wallet' }] },
    {
      group: 'Requests',
      items: [
        { to: '/student/leave', label: 'Apply Leave', icon: 'far fa-envelope' },
        { to: '/student/feedback', label: 'Feedback', icon: 'far fa-comment' },
      ],
    },
    { group: 'People', items: [{ to: '/student/messages', label: 'Messages', icon: 'far fa-comments', count: 'messages' }] },
  ],
}
