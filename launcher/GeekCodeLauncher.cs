// GeekCode.exe: abre a plataforma com dois cliques.
// 1. confere se o Node.js está instalado;
// 2. instala as dependências (npm install) na primeira vez;
// 3. compila o site (vite build) quando o código mudou desde a última compilação;
// 4. sobe o servidor único (site + executor) em http://127.0.0.1:3001 e abre o navegador.
// Fechar a janela do console encerra o servidor.
//
// Compilado por launcher/build-exe.ps1 com o csc do .NET Framework (C# 5, sem dependências).

using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;

internal static class GeekCodeLauncher
{
    private const string Url = "http://127.0.0.1:3001";

    private static int Main()
    {
        try { Console.OutputEncoding = new UTF8Encoding(false); } catch (IOException) { }
        Console.Title = "GeekCode";
        Banner();

        string root = FindProjectRoot();
        if (root == null)
        {
            return Fail("Não encontrei o projeto. Deixe o GeekCode.exe dentro da pasta do GeekCode (a que tem o package.json).");
        }
        Environment.CurrentDirectory = root;

        if (IsGeekCodeRunning())
        {
            Info("O GeekCode já está aberto. Abrindo o navegador...");
            OpenBrowser();
            Thread.Sleep(1500);
            return 0;
        }

        string node = FindOnPath("node.exe");
        if (node == null)
        {
            return Fail("Node.js não encontrado. Instale a versão LTS com:\n\n    winget install OpenJS.NodeJS.LTS\n\ne abra o GeekCode.exe de novo.");
        }

        if (!File.Exists(Path.Combine(root, "node_modules", "tsx", "dist", "cli.mjs")) ||
            !File.Exists(Path.Combine(root, "node_modules", "vite", "bin", "vite.js")))
        {
            Info("Primeira execução: instalando dependências (npm install). Isso leva alguns minutos...");
            if (Run("cmd.exe", "/d /s /c \"npm install --no-fund --no-audit\"") != 0)
            {
                return Fail("O npm install falhou. Veja as mensagens acima (conexão com a internet?).");
            }
        }

        if (SiteNeedsBuild(root))
        {
            Info("Compilando o site...");
            if (Run(node, "node_modules/vite/bin/vite.js build --logLevel warn") != 0)
            {
                return Fail("A compilação do site falhou. Veja as mensagens acima.");
            }
        }

        Info("Iniciando o servidor...");
        Process server = Start(node, "node_modules/tsx/dist/cli.mjs server/index.ts --serve");
        if (server == null) return Fail("Não consegui iniciar o servidor.");

        // Espera o servidor responder antes de abrir o navegador.
        DateTime deadline = DateTime.UtcNow.AddSeconds(45);
        while (DateTime.UtcNow < deadline && !server.HasExited && !IsGeekCodeRunning())
        {
            Thread.Sleep(400);
        }

        if (server.HasExited)
        {
            return Fail("O servidor parou logo ao iniciar. Veja as mensagens acima.");
        }
        if (IsGeekCodeRunning())
        {
            OpenBrowser();
            Info("Pronto! Deixe esta janela aberta enquanto estuda. Feche-a para encerrar o GeekCode.");
        }
        else
        {
            Info("O servidor está demorando para responder. Tente abrir " + Url + " no navegador.");
        }

        server.WaitForExit();
        return server.ExitCode == 0 ? 0 : Fail("O servidor foi encerrado.");
    }

    private static void Banner()
    {
        ConsoleColor old = Console.ForegroundColor;
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine();
        Console.WriteLine("   < GeekCode >  engenharia de software na prática");
        Console.ForegroundColor = old;
        Console.WriteLine();
    }

    private static void Info(string message)
    {
        ConsoleColor old = Console.ForegroundColor;
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.Write("  > ");
        Console.ForegroundColor = old;
        Console.WriteLine(message);
    }

    private static int Fail(string message)
    {
        ConsoleColor old = Console.ForegroundColor;
        Console.ForegroundColor = ConsoleColor.Magenta;
        Console.WriteLine();
        Console.WriteLine("  ! " + message);
        Console.ForegroundColor = old;
        Console.WriteLine();
        Console.WriteLine("  Pressione qualquer tecla para fechar.");
        try { Console.ReadKey(true); } catch (InvalidOperationException) { }
        return 1;
    }

    /// <summary>Pasta do exe, ou a pasta acima dela (caso o exe fique em launcher/).</summary>
    private static string FindProjectRoot()
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        for (int i = 0; i < 3 && dir != null; i++)
        {
            if (File.Exists(Path.Combine(dir, "package.json")) && File.Exists(Path.Combine(dir, "server", "index.ts")))
            {
                return dir;
            }
            DirectoryInfo parent = Directory.GetParent(dir.TrimEnd(Path.DirectorySeparatorChar));
            dir = parent == null ? null : parent.FullName;
        }
        return null;
    }

    private static string FindOnPath(string exe)
    {
        string path = Environment.GetEnvironmentVariable("PATH") ?? "";
        foreach (string part in path.Split(Path.PathSeparator))
        {
            string candidate = part.Trim().Trim('"');
            if (candidate.Length == 0) continue;
            try
            {
                string full = Path.Combine(candidate, exe);
                if (File.Exists(full)) return full;
            }
            catch (ArgumentException) { }
        }
        return null;
    }

    /// <summary>Compila quando não há build ou quando algum arquivo do site é mais novo que ele.</summary>
    private static bool SiteNeedsBuild(string root)
    {
        string built = Path.Combine(root, "dist", "index.html");
        if (!File.Exists(built)) return true;
        DateTime builtAt = File.GetLastWriteTimeUtc(built);
        string[] inputs = { "src", "public" };
        foreach (string folder in inputs)
        {
            string full = Path.Combine(root, folder);
            if (!Directory.Exists(full)) continue;
            foreach (string file in Directory.GetFiles(full, "*", SearchOption.AllDirectories))
            {
                if (File.GetLastWriteTimeUtc(file) > builtAt) return true;
            }
        }
        string[] files = { "index.html", "vite.config.ts", "package.json" };
        foreach (string file in files)
        {
            string full = Path.Combine(root, file);
            if (File.Exists(full) && File.GetLastWriteTimeUtc(full) > builtAt) return true;
        }
        return false;
    }

    private static bool IsGeekCodeRunning()
    {
        try
        {
            HttpWebRequest request = (HttpWebRequest)WebRequest.Create(Url + "/api/health");
            request.Timeout = 1500;
            request.Proxy = null;
            using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
            using (StreamReader reader = new StreamReader(response.GetResponseStream()))
            {
                return reader.ReadToEnd().Contains("\"runtimes\"");
            }
        }
        catch (WebException) { return false; }
        catch (IOException) { return false; }
    }

    private static void OpenBrowser()
    {
        try { Process.Start(new ProcessStartInfo(Url + "/roadmap") { UseShellExecute = true }); }
        catch (Exception) { Info("Abra " + Url + " no navegador."); }
    }

    private static Process Start(string file, string args)
    {
        ProcessStartInfo info = new ProcessStartInfo(file, args);
        info.UseShellExecute = false;
        info.WorkingDirectory = Environment.CurrentDirectory;
        try { return Process.Start(info); }
        catch (Exception) { return null; }
    }

    private static int Run(string file, string args)
    {
        Process p = Start(file, args);
        if (p == null) return -1;
        p.WaitForExit();
        return p.ExitCode;
    }
}
