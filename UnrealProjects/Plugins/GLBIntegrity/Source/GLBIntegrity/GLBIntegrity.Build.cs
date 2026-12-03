using UnrealBuildTool;

public class GLBIntegrity : ModuleRules
{
    public GLBIntegrity(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PrivateDependencyModuleNames.AddRange(new[] { "Core", "CoreUObject", "Engine", "Slate", "SlateCore", "ToolMenus" });
    }
}
