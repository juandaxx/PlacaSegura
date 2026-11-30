// PlacaSegura.exe: levanta PlacaSegura completo con Docker con un doble clic.
//
// Hace lo mismo que iniciar.bat: revisa que Docker este corriendo (abre Docker Desktop si
// esta cerrado), construye y levanta los contenedores, espera a que esten listos y abre la
// aplicacion en el navegador. Al final permite detenerlo con la tecla D.
//
// Uso:   PlacaSegura.exe                   inicia
//        PlacaSegura.exe detener           detiene (los datos se conservan)
//        PlacaSegura.exe --sin-navegador   inicia sin abrir el navegador
//
// Se compila con launcher\compilar.bat (usa el compilador de C# que trae Windows).
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Threading;

[assembly: AssemblyTitle("PlacaSegura")]
[assembly: AssemblyDescription("Inicia PlacaSegura con Docker")]
[assembly: AssemblyProduct("PlacaSegura")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

internal static class Programa
{
    private const string UrlDockerDesktop = "https://www.docker.com/products/docker-desktop/";
    private const string PuertoPorDefecto = "8080";
    private const int SegundosEsperaDocker = 180;

    private static int Main(string[] args)
    {
        Console.Title = "PlacaSegura";
        Console.OutputEncoding = Encoding.UTF8;

        bool detener = args.Any(a => a.Equals("detener", StringComparison.OrdinalIgnoreCase));
        bool abrirNavegador = !args.Any(a => a.Equals("--sin-navegador", StringComparison.OrdinalIgnoreCase));

        Titulo(detener ? "PlacaSegura - detener" : "PlacaSegura - inicio con Docker");

        string carpeta = BuscarProyecto(AppDomain.CurrentDomain.BaseDirectory);
        if (carpeta == null)
        {
            return Fallar("No se encontró docker-compose.yml. PlacaSegura.exe debe quedar en la carpeta del proyecto.");
        }
        Directory.SetCurrentDirectory(carpeta);

        if (!DockerInstalado())
        {
            return Fallar("No se encontró Docker. Instale Docker Desktop: " + UrlDockerDesktop);
        }
        if (!EsperarDocker())
        {
            return Fallar("Docker no respondió. Abra Docker Desktop y vuelva a ejecutar PlacaSegura.exe.");
        }

        return detener ? Detener() : Iniciar(Puerto(carpeta), abrirNavegador);
    }

    private static int Iniciar(string puerto, bool abrirNavegador)
    {
        Console.WriteLine("Construyendo y levantando los contenedores: base de datos, backend,");
        Console.WriteLine("programador de tareas y frontend. La primera vez tarda varios minutos");
        Console.WriteLine("porque descarga imágenes, instala dependencias y compila Angular.");
        Console.WriteLine();

        if (Docker("compose up -d --build --wait --wait-timeout 300") != 0)
        {
            return Fallar("Algún contenedor no quedó listo. Revise los registros con: docker compose logs backend");
        }

        string url = "http://localhost:" + puerto;
        Console.WriteLine();
        Titulo("PlacaSegura está listo");
        Console.WriteLine("  Aplicación:  " + url);
        Console.WriteLine("  Swagger:     " + url + "/docs");
        Console.WriteLine();
        Console.WriteLine("  Usuarios de prueba, si no se cambiaron en el .env:");
        Console.WriteLine("    Administrador:  admin@placasegura.test     /  Cambiar123!");
        Console.WriteLine("    Operador:       operador@placasegura.test  /  Operador123!");
        Console.WriteLine();

        if (abrirNavegador)
        {
            AbrirNavegador(url);
        }
        if (Console.IsInputRedirected)
        {
            return 0;
        }

        Console.WriteLine("Presione D para detener PlacaSegura, o cualquier otra tecla para cerrar esta ventana.");
        Console.WriteLine("Si cierra la ventana, PlacaSegura sigue funcionando.");
        if (Console.ReadKey(true).Key == ConsoleKey.D)
        {
            Console.WriteLine();
            return Detener();
        }
        return 0;
    }

    private static int Detener()
    {
        Console.WriteLine("Deteniendo PlacaSegura...");
        if (Docker("compose down") != 0)
        {
            return Fallar("No se pudo detener. Revise que Docker Desktop esté abierto.");
        }
        Console.WriteLine();
        Console.WriteLine("PlacaSegura se detuvo. Los datos se conservan: para volver a usarlo, abra PlacaSegura.exe.");
        Pausa();
        return 0;
    }

    /// <summary>Carpeta con docker-compose.yml: la del ejecutable o una superior.</summary>
    private static string BuscarProyecto(string desde)
    {
        for (DirectoryInfo carpeta = new DirectoryInfo(desde); carpeta != null; carpeta = carpeta.Parent)
        {
            if (File.Exists(Path.Combine(carpeta.FullName, "docker-compose.yml")))
            {
                return carpeta.FullName;
            }
        }
        return null;
    }

    /// <summary>Puerto de la aplicación: el de la variable PUERTO, el del .env o 8080.</summary>
    private static string Puerto(string carpeta)
    {
        string variable = Environment.GetEnvironmentVariable("PUERTO");
        if (!string.IsNullOrWhiteSpace(variable))
        {
            return variable.Trim();
        }

        string archivo = Path.Combine(carpeta, ".env");
        if (File.Exists(archivo))
        {
            foreach (string linea in File.ReadAllLines(archivo).Select(l => l.Trim()).Reverse())
            {
                if (linea.StartsWith("PUERTO=") && linea.Length > "PUERTO=".Length)
                {
                    return linea.Substring("PUERTO=".Length).Trim();
                }
            }
        }
        return PuertoPorDefecto;
    }

    private static bool DockerInstalado()
    {
        return DockerEnSilencio("--version", 20) == 0;
    }

    /// <summary>Si Docker no responde, abre Docker Desktop y espera a que arranque.</summary>
    private static bool EsperarDocker()
    {
        if (DockerEnSilencio("info", 30) == 0)
        {
            return true;
        }

        string programFiles = Environment.GetEnvironmentVariable("ProgramW6432");
        if (string.IsNullOrEmpty(programFiles))
        {
            programFiles = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        }
        string dockerDesktop = Path.Combine(programFiles, @"Docker\Docker\Docker Desktop.exe");
        if (!File.Exists(dockerDesktop))
        {
            return false;
        }

        Console.WriteLine("Docker Desktop no está abierto. Abriéndolo...");
        Process.Start(dockerDesktop);

        Stopwatch reloj = Stopwatch.StartNew();
        while (reloj.Elapsed.TotalSeconds < SegundosEsperaDocker)
        {
            Thread.Sleep(5000);
            if (DockerEnSilencio("info", 30) == 0)
            {
                Console.WriteLine("Docker está listo.");
                Console.WriteLine();
                return true;
            }
            Console.WriteLine("  Esperando a que Docker Desktop termine de arrancar...");
        }
        return false;
    }

    /// <summary>Ejecuta docker mostrando su salida en esta ventana. Devuelve el código de salida.</summary>
    private static int Docker(string argumentos)
    {
        ProcessStartInfo inicio = new ProcessStartInfo("docker", argumentos) { UseShellExecute = false };
        try
        {
            using (Process proceso = Process.Start(inicio))
            {
                proceso.WaitForExit();
                return proceso.ExitCode;
            }
        }
        catch (Win32Exception)
        {
            return -1;
        }
    }

    /// <summary>Ejecuta docker sin mostrar nada. Devuelve el código de salida, o -1 si no responde a tiempo.</summary>
    private static int DockerEnSilencio(string argumentos, int segundos)
    {
        ProcessStartInfo inicio = new ProcessStartInfo("docker", argumentos)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        try
        {
            using (Process proceso = Process.Start(inicio))
            {
                proceso.OutputDataReceived += delegate { };
                proceso.ErrorDataReceived += delegate { };
                proceso.BeginOutputReadLine();
                proceso.BeginErrorReadLine();
                if (!proceso.WaitForExit(segundos * 1000))
                {
                    try { proceso.Kill(); } catch (InvalidOperationException) { }
                    return -1;
                }
                proceso.WaitForExit();
                return proceso.ExitCode;
            }
        }
        catch (Win32Exception)
        {
            return -1;
        }
    }

    private static void AbrirNavegador(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch (Exception)
        {
            Console.WriteLine("Abra en el navegador: " + url);
        }
    }

    private static void Titulo(string texto)
    {
        string linea = new string('=', 44);
        Console.WriteLine();
        Console.WriteLine(" " + linea);
        Console.WriteLine("   " + texto);
        Console.WriteLine(" " + linea);
        Console.WriteLine();
    }

    private static int Fallar(string mensaje)
    {
        Console.WriteLine();
        ConsoleColor anterior = Console.ForegroundColor;
        Console.ForegroundColor = ConsoleColor.Red;
        Console.WriteLine("[ERROR] " + mensaje);
        Console.ForegroundColor = anterior;
        Pausa();
        return 1;
    }

    private static void Pausa()
    {
        if (Console.IsInputRedirected)
        {
            return;
        }
        Console.WriteLine();
        Console.WriteLine("Presione una tecla para cerrar...");
        Console.ReadKey(true);
    }
}
