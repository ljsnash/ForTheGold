#include "Modules/ModuleManager.h"
#include "Framework/Commands/UIAction.h"
#include "HAL/FileManager.h"
#include "HAL/PlatformProcess.h"
#include "HAL/PlatformMisc.h"
#include "Misc/FileHelper.h"
#include "Misc/MessageDialog.h"
#include "Misc/Paths.h"
#include "Misc/ScopedSlowTask.h"
#include "ToolMenus.h"

#define LOCTEXT_NAMESPACE "GLBIntegrity"
DEFINE_LOG_CATEGORY_STATIC(LogGLBIntegrity, Log, All);

class FGLBIntegrityModule : public IModuleInterface
{
public:
    virtual void StartupModule() override
    {
        UToolMenus::RegisterStartupCallback(FSimpleMulticastDelegate::FDelegate::CreateRaw(this, &FGLBIntegrityModule::RegisterMenus));
    }

    virtual void ShutdownModule() override
    {
        UToolMenus::UnRegisterStartupCallback(this);
        UToolMenus::UnregisterOwner(this);
    }

private:
    void RegisterMenus()
    {
        FToolMenuOwnerScoped Owner(this);
        UToolMenu* Menu = UToolMenus::Get()->ExtendMenu("LevelEditor.MainMenu.Tools");
        FToolMenuSection& Section = Menu->FindOrAddSection("GLBIntegrity", LOCTEXT("Section", "GLB Integrity"));
        Section.AddMenuEntry("CheckGLB", LOCTEXT("Check", "Check GLB resources"),
            LOCTEXT("CheckTip", "Compare local GLB files with GLB.manifest.json (SHA-256)."), FSlateIcon(),
            FUIAction(FExecuteAction::CreateRaw(this, &FGLBIntegrityModule::Run, false)));
        Section.AddMenuEntry("GenerateGLB", LOCTEXT("Generate", "Generate GLB manifest..."),
            LOCTEXT("GenerateTip", "Replace the manifest with the current local resource hashes."), FSlateIcon(),
            FUIAction(FExecuteAction::CreateRaw(this, &FGLBIntegrityModule::Run, true)));
    }

    void Run(bool bGenerate)
    {
        // Search upward from the project so the repository can be moved to another machine.
        FString Root = FPaths::ConvertRelativePathToFull(FPaths::ProjectDir());
        FPaths::NormalizeDirectoryName(Root);
        FString Script;
        for (;;)
        {
            Script = FPaths::Combine(Root, TEXT("Tools/GLBIntegrity/GLBIntegrity.ps1"));
            if (FPaths::FileExists(Script)) { break; }
            const FString Parent = FPaths::GetPath(Root);
            if (Parent.IsEmpty() || Parent == Root)
            {
                FMessageDialog::Open(EAppMsgType::Ok, LOCTEXT("MissingTool", "Cannot find Tools/GLBIntegrity/GLBIntegrity.ps1 above this project. Keep the project inside the ForTheGold repository."));
                return;
            }
            Root = Parent;
        }
        if (bGenerate && FMessageDialog::Open(EAppMsgType::YesNo,
            LOCTEXT("Confirm", "Replace GLB.manifest.json with the current local GLB hashes? Only do this after reviewing resource changes. Commit the updated manifest separately.")) != EAppReturnType::Yes)
        {
            return;
        }

        const FString Report = FPaths::ConvertRelativePathToFull(FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("GLBIntegrity/LastReport.txt")));
        const FString Arguments = FString::Printf(
            TEXT("-NoProfile -ExecutionPolicy Bypass -File \"%s\" -Action %s -RepositoryRoot \"%s\" -ReportPath \"%s\""),
            *Script, bGenerate ? TEXT("Generate") : TEXT("Check"), *Root, *Report);
        const FString PowerShell = FPaths::Combine(FPlatformMisc::GetEnvironmentVariable(TEXT("SystemRoot")), TEXT("System32/WindowsPowerShell/v1.0/powershell.exe"));
        IFileManager::Get().Delete(*Report);
        FScopedSlowTask Task(1.f, LOCTEXT("Running", "Computing GLB SHA-256 hashes. Please wait..."));
        Task.MakeDialog(false);
        int32 ReturnCode = -1;
        FString Output, Errors;
        const bool bStarted = FPlatformProcess::ExecProcess(*PowerShell, *Arguments, &ReturnCode, &Output, &Errors);
        FString Result;
        if (!bStarted || !FFileHelper::LoadFileToString(Result, *Report))
        {
            ReturnCode = 2;
            Result = TEXT("Could not complete GLB integrity operation.\n") + Output + TEXT("\n") + Errors;
        }
        const FString Status = ReturnCode == 0 ? TEXT("SUCCESS") : (ReturnCode == 1 ? TEXT("MISMATCH") : TEXT("ERROR"));
        UE_LOG(LogGLBIntegrity, Display, TEXT("%s\n%s\n%s"), *Status, *Result, *Errors);
        FMessageDialog::Open(EAppMsgType::Ok, FText::FromString(
            Status + TEXT("\n\n") + Result.Left(4000) + TEXT("\n\nFull report: ") + Report));
    }
};

IMPLEMENT_MODULE(FGLBIntegrityModule, GLBIntegrity)
#undef LOCTEXT_NAMESPACE
