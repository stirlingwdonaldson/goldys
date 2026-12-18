import datetime
import json
import subprocess

NAMES = ['goldys-prod-' + s + '-1' for s in ['backend', 'frontend', 'pi-bridge',
         'postgres', 'sftp', 'timesfm', 'product-classify', 'opentable-browser']]
NAMES.append('goldys-pi-worker-production')
FORMAT = '''{"name":{{json .Name}},"image":{{json .Image}},"status":{{json .State.Status}},"user":{{json .Config.User}},"readonly":{{json .HostConfig.ReadonlyRootfs}},"networks":{{json .NetworkSettings.Networks}},"network_mode":{{json .HostConfig.NetworkMode}},"privileged":{{json .HostConfig.Privileged}},"cap_drop":{{json .HostConfig.CapDrop}},"cap_add":{{json .HostConfig.CapAdd}},"security_opt":{{json .HostConfig.SecurityOpt}},"memory":{{json .HostConfig.Memory}},"nano_cpus":{{json .HostConfig.NanoCpus}},"pids_limit":{{json .HostConfig.PidsLimit}},"healthcheck_present":{{if (index .Config "Healthcheck")}}true{{else}}false{{end}},"restart":{{json .HostConfig.RestartPolicy}},"ports":{{json .HostConfig.PortBindings}},"mounts":{{json .Mounts}},"project":{{json (index .Config.Labels "com.docker.compose.project")}},"service":{{json (index .Config.Labels "com.docker.compose.service")}},"working_directory":{{json (index .Config.Labels "com.docker.compose.project.working_dir")}},"config_files":{{json (index .Config.Labels "com.docker.compose.project.config_files")}}}'''


def main():
    raw = subprocess.check_output(['docker', 'inspect', '--format', FORMAT, *NAMES], stderr=subprocess.DEVNULL)
    units = subprocess.check_output(['systemctl', 'show', 'goldys-pi-production.service',
        '-p', 'FragmentPath', '-p', 'DropInPaths', '-p', 'EnvironmentFiles', '-p', 'WorkingDirectory'],
        stderr=subprocess.DEVNULL).decode().splitlines()
    print(json.dumps({'observed_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'containers': [json.loads(line) for line in raw.decode().splitlines()], 'worker_launch_paths': units}, indent=2))


if __name__ == '__main__':
    main()
