import Swal from 'sweetalert2';

export function getThemedSwal() {
  const isDark = document.documentElement.classList.contains('dark');
  return Swal.mixin({
    background: isDark ? '#18181b' : '#ffffff',
    color: isDark ? '#f4f4f5' : '#18181b',
    confirmButtonColor: '#2563eb',
    cancelButtonColor: isDark ? '#3f3f46' : '#71717a',
    reverseButtons: true,
  });
}
