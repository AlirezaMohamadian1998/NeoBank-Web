export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-xs font-medium text-[#FB7185]" role="alert">
      {message}
    </p>
  );
}
