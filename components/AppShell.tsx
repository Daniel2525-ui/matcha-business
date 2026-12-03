import { OrderBar } from "./OrderBar";
import { TabBar } from "./TabBar";

export function AppShell({ children, tabs, footer, orderBar }: { children: React.ReactNode; tabs?: boolean; footer?: React.ReactNode; orderBar?: boolean }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[430px] flex-col bg-paper text-[13px] leading-[1.45] shadow-[0_0_40px_#0000000f]">
      <main className="flex-1">{children}</main>
      {footer && <div className="sticky bottom-0 border-t border-line bg-paper px-4 pb-4 pt-3">{footer}</div>}
      {(tabs || orderBar) && (
        <div className="sticky bottom-0">
          {orderBar && <OrderBar />}
          {tabs && <TabBar />}
        </div>
      )}
    </div>
  );
}
