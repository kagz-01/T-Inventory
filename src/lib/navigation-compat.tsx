"use client";

import React from "react";
import {
  Link as TanStackLink,
  useNavigate,
  useRouter,
  useRouterState,
  useParams as useTanStackParams,
  redirect as tanstackRedirect,
  notFound as tanstackNotFound,
} from "@tanstack/react-router";

export function redirect(to: string): never {
  throw tanstackRedirect({ to: to as any });
}

export function notFound(): never {
  throw tanstackNotFound();
}

export function CompatLink({
  href,
  children,
  className,
  onClick,
  ...rest
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  [key: string]: unknown;
}) {
  return (
    <TanStackLink
      to={href as any}
      className={className}
      onClick={onClick}
      {...(rest as any)}
    >
      {children}
    </TanStackLink>
  );
}

export function useCompatRouter() {
  const navigate = useNavigate();
  const router = useRouter();
  return {
    push: (href: string) => navigate({ to: href as any }),
    replace: (href: string) => navigate({ to: href as any, replace: true }),
    back: () => router.history.back(),
    refresh: () => router.invalidate(),
  };
}

export function useCompatPathname(): string {
  return useRouterState({ select: (s) => s.location.pathname });
}

export function useCompatSearchParams(): URLSearchParams {
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  return new URLSearchParams(searchStr);
}

export function useCompatParams<T extends Record<string, string>>(): T {
  return useTanStackParams({ strict: false } as any) as T;
}

export function CompatImage({
  src,
  alt,
  width,
  height,
  className,
  priority: _priority,
  ...rest
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  [key: string]: unknown;
}) {
  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={className}
      {...(rest as any)}
    />
  );
}
