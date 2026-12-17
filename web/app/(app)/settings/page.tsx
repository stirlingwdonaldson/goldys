import { ClassicAppSetting } from "@/components/settings/classic-app-setting";
import { ThemeSetting } from "@/components/settings/theme-setting";
import { PageHeader } from "@/components/templates/page-header";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" />
      <ThemeSetting />
      <ClassicAppSetting />
    </div>
  );
}
